const scope = self;
const post = (m, transfer) => scope.postMessage(m, transfer ?? []);
scope.onmessage = (e) => {
  import("./mapTestWorkerCore-D1iUdFRw.js").then(function(n) {
    return n.ei;
  }).then((c) => c.runMapTest(e.data, post)).catch((err) => post({ k: "failed", error: err.message }));
};
