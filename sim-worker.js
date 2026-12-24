importScripts('engine.js');
let run = 0;
onmessage = ({ data: d }) => {
  const id = ++run; if (d.stop) return;
  Engine.loop(d.job, d.model, d.limit, d.seed, (part, end) => { if (id === run) postMessage({ part, end, id: d.id }) }, () => id !== run);
};
