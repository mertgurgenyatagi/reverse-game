// The screens. Each one builds its elements once and then updates them as the
// lobby changes, so typing and playback are not interrupted.
import { BARS, MAX_MS, peaks } from './audio.js';

const NAME_KEY = 'tersten.name';
const MUTE = 'Discord’da mikrofonunuzu kapatmayı unutmayın.';
const OFFLINE = 'Bağlantı kurulamadı. Tekrar deneyin.';
const DOING = {
  listen: 'dinliyor.',
  record: 'kayıt yapıyor.',
  guess: 'tahminini yazıyor.',
};

export function createApp({ root, store, audio, storage, tickMs = 1000 }) {
  const document = root.ownerDocument;
  const window = document.defaultView;

  let session = null; // { code, role, unwatch, lobby, counted }
  let view = null; // { key, update, destroy }
  let stopSound = null;

  function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value);
    }
    el.append(...children);
    return el;
  }

  const button = (label, onclick, kind = '') =>
    h('button', { type: 'button', class: `button ${kind}`, onclick }, label);

  const codeLabel = h('span', { class: 'room-code' });
  const room = h('div', { class: 'room' }, codeLabel, button('Ayrıl', leave, 'quiet'));
  const header = h('header', {}, h('span', { class: 'brand' }, 'tersten'), room);
  const stage = h('main');
  root.replaceChildren(header, stage);

  function show(key, build) {
    if (view?.key !== key) {
      view?.destroy?.();
      stopSound?.();
      const el = h('section', { class: 'screen' });
      view = { key, ...build(el) };
      header.hidden = !session;
      // The waiting screen already shows the number large.
      codeLabel.textContent = key === 'wait' ? '' : (session?.code ?? '');
      stage.replaceChildren(el);
    }
    view.update?.(session?.lobby);
  }

  function wave() {
    const bars = Array.from({ length: BARS }, () => h('i'));
    const set = (index, level) => bars[index].style.setProperty('--level', level.toFixed(3));
    return {
      el: h('div', { class: 'wave', 'aria-hidden': 'true' }, ...bars),
      set,
      fill: (levels) => bars.forEach((_, i) => set(i, levels[i] ?? 0)),
      progress: (done) =>
        bars.forEach((bar, i) => bar.classList.toggle('played', i < done * BARS)),
    };
  }

  // One playable recording.
  function clip(label, { reversed = false, main = false, onPlay } = {}) {
    const drawing = wave();
    const play = h('button', {
      type: 'button',
      class: 'play',
      'aria-label': `${label}: dinle`,
      onclick: toggle,
    });
    const el = h(
      'div',
      { class: `clip${reversed ? ' reversed' : ''}${main ? ' main' : ''}` },
      play,
      h('div', { class: 'clip-body' }, h('span', { class: 'clip-label' }, label), drawing.el),
    );
    el.hidden = true;

    let bytes = null;
    let buffer = null;
    let stop = null;

    function toggle() {
      if (stop) return stop();
      if (!buffer) return;
      stopSound?.();
      onPlay?.();
      play.classList.add('playing');
      stop = stopSound = audio.play(buffer, drawing.progress, () => {
        stop = stopSound = null;
        play.classList.remove('playing');
        drawing.progress(0);
      });
    }

    async function set(next) {
      if (next === bytes) return;
      stop?.();
      bytes = next;
      buffer = null;
      el.hidden = !next;
      if (!next) return;
      const decoded = await audio.decode(next);
      if (bytes !== next) return;
      buffer = reversed ? audio.reverse(decoded) : decoded;
      drawing.fill(peaks(buffer));
    }

    return { el, set };
  }

  // The record button, with the live wave that replaces `children` while the
  // microphone is on.
  function recorder({ onStart, onStop, onClip, onError }, ...children) {
    const live = wave();
    const slot = h('div', { class: 'slot' }, h('div', { class: 'live' }, live.el), ...children);
    const mic = h('button', { type: 'button', class: 'record', onclick: toggle });
    mic.innerHTML =
      '<svg viewBox="0 0 84 84" aria-hidden="true">' +
      '<circle cx="42" cy="42" r="40"/><circle class="time" cx="42" cy="42" r="40" pathLength="100"/>' +
      '</svg><span></span>';
    mic.style.setProperty('--max', `${MAX_MS}ms`);
    const caption = h('p', { class: 'caption' });
    const label = (text) => {
      caption.textContent = text;
      mic.setAttribute('aria-label', text);
    };
    label('Kayda başla');

    let active = null;
    let busy = false;
    let destroyed = false;
    let recorded = false;
    const settle = () => {
      active = null;
      slot.classList.remove('recording');
      mic.classList.remove('recording');
      label(recorded ? 'Yeniden kaydet' : 'Kayda başla');
    };

    async function toggle() {
      if (active) return active.stop();
      if (busy) return;
      busy = true;
      stopSound?.();
      onError('');
      try {
        live.fill([]);
        const recording = await audio.record(live.set);
        if (destroyed) return recording.stop();
        active = recording;
        slot.classList.add('recording');
        mic.classList.add('recording');
        label('Bitir');
        onStart();
        const bytes = await recording.done;
        if (destroyed) return;
        settle();
        await audio.decode(bytes); // rejects a recording too short to play
        recorded = true;
        settle();
        await onClip(bytes);
      } catch (error) {
        const denied = error?.name === 'NotAllowedError' || error?.name === 'NotFoundError';
        onError(
          denied
            ? 'Mikrofona erişilemiyor. Tarayıcıdan izin verin.'
            : 'Kayıt alınamadı. Tekrar deneyin.',
        );
      } finally {
        busy = false;
        settle();
        if (!destroyed) onStop?.();
      }
    }

    return {
      slot,
      control: h('div', { class: 'mic' }, mic, caption),
      destroy() {
        destroyed = true;
        active?.stop();
      },
    };
  }

  const message = () => h('p', { class: 'message', role: 'alert' });

  // Disables a button while its action runs, and reports a failure.
  async function attempt(control, note, action) {
    control.disabled = true;
    note.textContent = '';
    try {
      await action();
    } catch {
      note.textContent = OFFLINE;
    } finally {
      control.disabled = false;
    }
  }

  function homeScreen(notice = '') {
    return (el) => {
      const name = h('input', {
        type: 'text',
        maxlength: '20',
        placeholder: 'Adınız',
        'aria-label': 'Adınız',
        autocomplete: 'nickname',
      });
      name.value = storage.getItem(NAME_KEY) ?? '';
      const code = h('input', {
        type: 'text',
        class: 'code-input',
        inputmode: 'numeric',
        maxlength: '3',
        placeholder: 'Numara',
        'aria-label': 'Lobi numarası',
      });
      const note = message();
      note.textContent = notice;

      const create = button('Lobi oluştur', () => enterLobby(null), 'primary');
      const join = h('button', { type: 'submit', class: 'button' }, 'Katıl');

      async function enterLobby(number) {
        const player = name.value.trim();
        if (!player) {
          note.textContent = 'Adınızı yazın.';
          name.focus();
          return;
        }
        storage.setItem(NAME_KEY, player);
        note.textContent = '';
        create.disabled = join.disabled = true;
        try {
          if (number) await store.join(number, player);
          enter(number ?? (await store.create(player)), number ? 'guest' : 'host');
        } catch (error) {
          note.textContent =
            error.reason === 'missing'
              ? 'Bu numarada lobi yok.'
              : error.reason === 'full'
                ? 'Lobi dolu.'
                : OFFLINE;
          create.disabled = join.disabled = false;
        }
      }

      const form = h(
        'form',
        {
          onsubmit: (event) => {
            event.preventDefault();
            const number = code.value.trim();
            if (number && !/^\d{3}$/.test(number)) {
              note.textContent = 'Numara 3 haneli olmalı.';
              return;
            }
            enterLobby(number || null);
          },
        },
        name,
        create,
        h('div', { class: 'join' }, code, join),
      );
      el.classList.add('home');
      el.append(h('h1', { class: 'wordmark' }, 'tersten'), form, note);
    };
  }

  function waitingScreen(el) {
    el.append(
      h('p', { class: 'big-number' }, session.code),
      h('p', {}, 'Bu numarayı arkadaşınıza söyleyin.'),
      h('p', { class: 'soft' }, 'Arkadaşınız bekleniyor.'),
    );
    return {};
  }

  function countdownScreen(friend) {
    return (el) => {
      let left = 5;
      const number = h('p', { class: 'big-number' }, String(left));
      el.append(h('p', {}, `${friend} ile oyun başlıyor.`), number);
      const timer = window.setInterval(() => {
        left -= 1;
        if (left > 0) {
          number.textContent = String(left);
          return;
        }
        window.clearInterval(timer);
        session.counted = true;
        render(session.lobby);
      }, tickMs);
      return { destroy: () => window.clearInterval(timer) };
    };
  }

  // The first player, before anything is recorded.
  function recordScreen(el) {
    let draft = null;
    const own = clip('Kaydınız');
    const note = message();
    const confirm = button(
      'Onayla',
      () => attempt(confirm, note, () => store.sendOriginal(session.code, draft)),
      'primary',
    );
    confirm.disabled = true;

    const mic = recorder(
      {
        onStart: () => (confirm.disabled = true),
        onStop: () => {
          confirm.disabled = !draft;
        },
        onClip: async (bytes) => {
          draft = bytes;
          await own.set(bytes);
        },
        onError: (text) => (note.textContent = text),
      },
      own.el,
    );

    el.append(
      h('h2', {}, 'Sıra sizde'),
      h('p', { class: 'soft' }, MUTE),
      mic.slot,
      mic.control,
      confirm,
      note,
    );
    return { destroy: mic.destroy };
  }

  function waitForRecordScreen(friend) {
    return (el) => {
      el.append(
        h('div', { class: 'idle', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i')),
        h('p', {}, `${friend} kayıt yapıyor.`),
      );
      return {};
    };
  }

  // The second player: listen backwards, imitate, guess.
  function imitateScreen(el) {
    const { code } = session;
    const doing = (value) => {
      if (session?.lobby.doing !== value) store.setDoing(code, value).catch(() => {});
    };
    const note = message();
    const heard = clip('Duyduğunuz', { reversed: true, main: true, onPlay: () => doing('listen') });
    const mine = clip('Taklidinizin tersi', { reversed: true, onPlay: () => doing('guess') });

    const input = h('input', {
      type: 'text',
      maxlength: '200',
      placeholder: 'Tahmininiz',
      'aria-label': 'Tahmininiz',
      autocomplete: 'off',
    });
    const send = h('button', { type: 'submit', class: 'button primary' }, 'Gönder');
    send.disabled = true;
    input.addEventListener('input', () => {
      send.disabled = !input.value.trim();
      doing('guess');
    });
    const form = h(
      'form',
      {
        onsubmit: (event) => {
          event.preventDefault();
          const guess = input.value.trim();
          if (guess) attempt(send, note, () => store.sendGuess(code, guess));
        },
      },
      input,
      send,
    );
    form.hidden = true;

    const mic = recorder(
      {
        onStart: () => doing('record'),
        onStop: () => doing(session.lobby.imitation ? 'guess' : 'listen'),
        onClip: (bytes) => store.sendImitation(code, bytes),
        onError: (text) => (note.textContent = text),
      },
      mine.el,
    );

    el.append(heard.el, mic.slot, mic.control, form, note);
    return {
      update(lobby) {
        heard.set(lobby.original);
        mine.set(lobby.imitation);
        form.hidden = !lobby.imitation;
      },
      destroy: mic.destroy,
    };
  }

  // The first player, while the friend works.
  function watchScreen(friend) {
    return (el) => {
      const original = clip('Kaydınız');
      const reversed = clip('Kaydınızın tersi', { reversed: true });
      const theirs = clip('Taklit');
      const theirsReversed = clip('Taklidin tersi', { reversed: true });
      const status = h('p', { class: 'status', 'aria-live': 'polite' });
      el.append(
        original.el,
        h('p', { class: 'soft' }, MUTE),
        reversed.el,
        status,
        theirs.el,
        theirsReversed.el,
      );
      return {
        update(lobby) {
          original.set(lobby.original);
          reversed.set(lobby.original);
          theirs.set(lobby.imitation);
          theirsReversed.set(lobby.imitation);
          status.textContent = `${friend} ${DOING[lobby.doing]}`;
        },
      };
    };
  }

  function revealScreen(friend, guessedByMe) {
    return (el) => {
      const { code, role } = session;
      const original = clip('Orijinal', { main: true });
      const others = [
        clip('Orijinalin tersi', { reversed: true }),
        clip('Taklit'),
        clip('Taklidin tersi', { reversed: true }),
      ];
      const guess = h('blockquote');
      const who = h('p', { class: 'soft' }, guessedByMe ? 'Tahmininiz' : `${friend} şunu tahmin etti`);
      const status = h('p', { class: 'status', 'aria-live': 'polite' });
      const note = message();
      let ready = false;
      const readyButton = button(
        'Hazırım',
        () =>
          attempt(readyButton, note, () =>
            store.setReady(code, role, session.lobby.round, !ready),
          ),
        'primary',
      );

      el.append(
        original.el,
        h('div', { class: 'guess' }, who, guess),
        ...others.map((item) => item.el),
        status,
        readyButton,
        note,
      );
      return {
        update(lobby) {
          original.set(lobby.original);
          others[0].set(lobby.original);
          others[1].set(lobby.imitation);
          others[2].set(lobby.imitation);
          guess.textContent = lobby.guess;
          ready = lobby.ready[role];
          const friendReady = lobby.ready[role === 'host' ? 'guest' : 'host'];
          status.textContent = friendReady
            ? `${friend} hazır.`
            : ready
              ? `${friend} bekleniyor.`
              : '';
          readyButton.textContent = ready ? 'Vazgeç' : 'Hazırım';
          readyButton.classList.toggle('primary', !ready);
        },
      };
    };
  }

  function render(lobby) {
    session.lobby = lobby;
    if (lobby.phase === 'wait') return show('wait', waitingScreen);

    const friend = session.role === 'host' ? lobby.guest : lobby.host;
    const first = lobby.a === session.role;

    if (lobby.phase === 'record' && lobby.round === 1 && !session.counted) {
      return show('countdown', countdownScreen(friend));
    }

    const key = `${lobby.phase}:${lobby.round}`;
    if (lobby.phase === 'record') {
      show(key, first ? recordScreen : waitForRecordScreen(friend));
    } else if (lobby.phase === 'imitate') {
      show(key, first ? watchScreen(friend) : imitateScreen);
    } else {
      show(key, revealScreen(friend, !first));
    }
  }

  function enter(code, role) {
    session = { code, role, lobby: null, counted: false };
    const mine = session;
    mine.unwatch = store.watch(
      code,
      (lobby) => {
        if (session !== mine) return;
        if (lobby) render(lobby);
        else end('Diğer oyuncu ayrıldı.');
      },
      () => {
        if (session === mine) end(OFFLINE);
      },
    );
  }

  function end(notice) {
    session.unwatch?.();
    session = null;
    if (view) view.key = null; // rebuild even if home is still showing
    show('home', homeScreen(notice));
  }

  function leave() {
    const { code } = session;
    end('');
    store.leave(code).catch(() => {});
  }

  // There is no rejoining, so closing the page ends the game.
  window.addEventListener('pagehide', () => {
    if (session) store.leaveOnClose(session.code);
  });
  window.addEventListener('beforeunload', (event) => {
    if (session?.lobby?.guest) event.preventDefault();
  });

  show('home', homeScreen());
}
