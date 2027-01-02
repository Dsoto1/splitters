for (const f of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[f] = function () { window.__n = (window.__n || 0) + 1; };
