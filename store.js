// Everything that touches Firestore. One document per lobby holds the whole game.
// The Firestore functions are passed in, so this file has no imports.

const STALE_MS = 2 * 60 * 60 * 1000; // matches isStale() in firestore.rules

export class LobbyError extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason; // 'missing' or 'full'
  }
}

const other = (role) => (role === 'host' ? 'guest' : 'host');

const emptyRound = () => ({
  original: null,
  imitation: null,
  doing: 'listen',
  guess: '',
  ready: { host: false, guest: false },
});

export function createStore({ fs, db, config }) {
  const ref = (code) => fs.doc(db, 'lobbies', code);
  const isStale = (lobby) =>
    Date.now() - (lobby.updatedAt?.toMillis() ?? Date.now()) > STALE_MS;
  const update = (code, patch) =>
    fs.updateDoc(ref(code), { ...patch, updatedAt: fs.serverTimestamp() });

  return {
    async create(name) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const code = String(100 + Math.floor(Math.random() * 900));
        const taken = await fs.runTransaction(db, async (tx) => {
          const snap = await tx.get(ref(code));
          if (snap.exists() && !isStale(snap.data())) return true;
          tx.set(ref(code), {
            host: name,
            guest: null,
            phase: 'wait',
            a: 'host',
            round: 1,
            ...emptyRound(),
            updatedAt: fs.serverTimestamp(),
          });
          return false;
        });
        if (!taken) return code;
      }
      throw new Error('no free lobby code');
    },

    async join(code, name) {
      await fs.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref(code));
        if (!snap.exists() || isStale(snap.data())) throw new LobbyError('missing');
        if (snap.data().guest !== null) throw new LobbyError('full');
        tx.update(ref(code), {
          guest: name,
          phase: 'record',
          a: Math.random() < 0.5 ? 'host' : 'guest',
          updatedAt: fs.serverTimestamp(),
        });
      });
    },

    // Calls back with the lobby, or with null once it is gone.
    watch(code, onLobby, onError) {
      const cache = {};
      // Keeps the same array while a clip is unchanged, so the screen can tell.
      const clip = (key, value) => {
        if (!value) return null;
        if (!cache[key]?.value.isEqual(value)) {
          cache[key] = { value, bytes: value.toUint8Array() };
        }
        return cache[key].bytes;
      };
      return fs.onSnapshot(
        ref(code),
        (snap) => {
          if (!snap.exists()) {
            if (!snap.metadata.fromCache) onLobby(null);
            return;
          }
          const data = snap.data();
          onLobby({
            ...data,
            original: clip('original', data.original),
            imitation: clip('imitation', data.imitation),
          });
        },
        onError,
      );
    },

    sendOriginal: (code, bytes) =>
      update(code, {
        original: fs.Bytes.fromUint8Array(bytes),
        phase: 'imitate',
        doing: 'listen',
      }),

    setDoing: (code, doing) => update(code, { doing }),

    sendImitation: (code, bytes) =>
      update(code, { imitation: fs.Bytes.fromUint8Array(bytes), doing: 'guess' }),

    sendGuess: (code, guess) => update(code, { guess, phase: 'reveal' }),

    // When the second player gets ready, the next round starts with roles
    // swapped and the old recordings are dropped.
    async setReady(code, role, round, value) {
      await fs.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref(code));
        const lobby = snap.data();
        if (!lobby || lobby.phase !== 'reveal' || lobby.round !== round) return;
        const patch =
          value && lobby.ready[other(role)]
            ? { ...emptyRound(), phase: 'record', a: other(lobby.a), round: round + 1 }
            : { [`ready.${role}`]: value };
        tx.update(ref(code), { ...patch, updatedAt: fs.serverTimestamp() });
      });
    },

    leave: (code) => fs.deleteDoc(ref(code)),

    // For a closing tab: a plain request that outlives the page.
    leaveOnClose(code) {
      const url =
        `https://firestore.googleapis.com/v1/projects/${config.projectId}` +
        `/databases/(default)/documents/lobbies/${code}?key=${config.apiKey}`;
      fetch(url, { method: 'DELETE', keepalive: true }).catch(() => {});
    },
  };
}
