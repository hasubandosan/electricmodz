// Блок «Сеть и аварии»: напряжение сети и пробой на корпус; после события схема пересчитывается.
const EVENTS = [['Норма 230 В', 230], ['Скачок 265 В', 265], ['Обрыв нуля ~380 В', 380],
  ['Просадка 170 В', 170], ['Нет питания', 0]];
const make = (text) => Object.assign(document.createElement('button'), { type: 'button', className: 'item', textContent: text });

export default {
  id: 'mains',
  init({ bus, state, data, $ }) {
    const earthed = new Set(data.components.filter((d) => d.behavior.earth && d.behavior.kind === 'load').map((d) => d.id));
    const faulty = (s) => s.components.some((c) => c.props?.fault);
    const apply = (fn) => { state.patch(fn); bus.emit('sim:run', {}); };
    const buttons = EVENTS.map(([text, volts]) => {
      const b = make(text);
      b.dataset.volts = volts;
      b.addEventListener('click', () => apply((s) => { s.mains = { volts }; }));
      return b;
    });
    const fault = make('Пробой на корпус');
    fault.addEventListener('click', () => apply((s) => {
      const on = !faulty(s);
      for (const c of s.components) if (earthed.has(c.type)) c.props = { ...c.props, fault: on };
    }));
    $('#mains').append(...buttons, fault);
    const mark = () => {
      const s = state.get();
      for (const b of buttons) b.classList.toggle('active', +b.dataset.volts === (s.mains?.volts ?? 230));
      fault.classList.toggle('active', faulty(s));
    };
    bus.on('state:changed', mark);
    mark();
  },
};
