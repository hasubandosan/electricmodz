// Удаление одиночной жилы или её изгиба (wire:remove).
export default {
  id: 'wire_remove',
  init({ bus, state }) {
    bus.on('wire:remove', ({ id, part, i }) => state.patch((s) => {
      if (part === 'bend') s.wires.find((w) => w.id === id)?.pts?.splice(+i, 1);
      else s.wires = s.wires.filter((w) => w.id !== id);
    }));
  },
};
