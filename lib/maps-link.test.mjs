// Corre con `node --test` (Node ≥ 22.18 quita los tipos del .ts importado).
import { test } from "node:test";
import assert from "node:assert/strict";

import { ALLOWED_MAPS_HOSTS, parseMapsCoords, resolveMapsLink } from "./maps-link.ts";

/** fetch falso: devuelve la respuesta que corresponde a cada URL y anota los pedidos. */
function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url: String(url), init });
    const route = routes[String(url)];
    if (!route) throw new Error(`pedido inesperado: ${url}`);
    if (route instanceof Error) throw route;
    return new Response(null, {
      status: route.status,
      headers: route.location ? { location: route.location } : {},
    });
  };
  return { impl, calls };
}

test("lista de hosts permitidos", () => {
  assert.deepEqual([...ALLOWED_MAPS_HOSTS].sort(), [
    "goo.gl",
    "google.com",
    "maps.app.goo.gl",
    "maps.google.com",
    "www.google.com",
    "www.google.com.ar",
  ]);
});

test("@lat,lng", () => {
  assert.deepEqual(parseMapsCoords("https://www.google.com/maps/@-34.5870,-58.4330,17z"), {
    lat: -34.587,
    lng: -58.433,
  });
});

test("!3d!4d gana sobre un @ distinto (el @ es la cámara, !3d!4d el lugar)", () => {
  assert.deepEqual(
    parseMapsCoords(
      "https://www.google.com/maps/place/Club+X/@-34.60,-58.39,15z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d-34.6037!4d-58.3816",
    ),
    { lat: -34.6037, lng: -58.3816 },
  );
});

test("q=lat,lng", () => {
  assert.deepEqual(parseMapsCoords("https://www.google.com/maps?q=-31.42,-64.18"), { lat: -31.42, lng: -64.18 });
  assert.deepEqual(parseMapsCoords("https://maps.google.com/?q=-31.42%2C-64.18"), { lat: -31.42, lng: -64.18 });
});

test("link de lugar sin coordenadas → null (link real de un DM del 10/12)", () => {
  assert.equal(
    parseMapsCoords(
      "https://maps.google.com/maps/place//data=!4m2!3m1!1s0x95a32e5cdea66285:0x41c03a18479ed5f9?entry=s&sa=X&hl=es",
    ),
    null,
  );
  assert.equal(parseMapsCoords("https://www.google.com/maps/place/Club+X/"), null);
});

test("link corto sin coordenadas → null (link real de un DM del 10/12)", () => {
  assert.equal(parseMapsCoords("https://maps.app.goo.gl/eFy5qRXGNxwHDfmYA?g_st=ac"), null);
});

test("coordenadas fuera de Argentina → null", () => {
  assert.equal(parseMapsCoords("https://www.google.com/maps/@40.7,-74.0,17z"), null);
});

test("resolve: sigue el link corto hasta las coordenadas", async () => {
  const short = "https://maps.app.goo.gl/eFy5qRXGNxwHDfmYA?g_st=ac";
  const { impl, calls } = fakeFetch({
    [short]: { status: 302, location: "https://www.google.com/maps/place/X/@-26.80,-65.20,17z/data=!3d-26.8312!4d-65.2045" },
  });
  assert.deepEqual(await resolveMapsLink(short, impl), { lat: -26.8312, lng: -65.2045 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.redirect, "manual");
  assert.ok(calls[0].init.signal, "lleva timeout");
});

test("resolve: un redirect a otro host se corta sin pedirlo", async () => {
  const short = "https://maps.app.goo.gl/abc";
  const { impl, calls } = fakeFetch({ [short]: { status: 302, location: "https://evil.com/@-34.6,-58.4" } });
  assert.equal(await resolveMapsLink(short, impl), null);
  assert.deepEqual(calls.map((c) => c.url), [short]);
});

test("resolve: más de 5 saltos → null", async () => {
  const routes = {};
  for (let i = 0; i < 7; i++) {
    routes[`https://goo.gl/${i}`] = { status: 301, location: `https://goo.gl/${i + 1}` };
  }
  const { impl, calls } = fakeFetch(routes);
  assert.equal(await resolveMapsLink("https://goo.gl/0", impl), null);
  assert.equal(calls.length, 5);
});

test("resolve: si fetch falla → null", async () => {
  const { impl } = fakeFetch({ "https://goo.gl/x": new Error("timeout") });
  assert.equal(await resolveMapsLink("https://goo.gl/x", impl), null);
});

test("resolve: link que ya trae coordenadas no hace pedidos", async () => {
  const { impl, calls } = fakeFetch({});
  assert.deepEqual(await resolveMapsLink("https://www.google.com/maps/@-34.6,-58.4,17z", impl), {
    lat: -34.6,
    lng: -58.4,
  });
  assert.equal(calls.length, 0);
});

test("resolve: link de un host no permitido no se pide", async () => {
  const { impl, calls } = fakeFetch({});
  assert.equal(await resolveMapsLink("https://evil.com/maps", impl), null);
  assert.equal(await resolveMapsLink("http://maps.app.goo.gl/x", impl), null);
  assert.equal(calls.length, 0);
});

test("resolve: Location relativa se resuelve contra el host actual", async () => {
  const { impl } = fakeFetch({
    "https://goo.gl/rel": { status: 302, location: "/maps/@-34.6,-58.4,17z" },
  });
  // goo.gl + /maps/@… → https://goo.gl/maps/@-34.6,-58.4,17z, que ya trae coordenadas.
  assert.deepEqual(await resolveMapsLink("https://goo.gl/rel", impl), { lat: -34.6, lng: -58.4 });
});

test("revisión final: el @ de búsquedas y recorridos es la cámara, no la cancha → null", () => {
  assert.equal(parseMapsCoords("https://www.google.com/maps/dir/Casa/Cancha/@-34.60,-58.40,14z"), null);
  assert.equal(
    parseMapsCoords("https://www.google.com/maps/dir/A/B/@-34.60,-58.40,14z/data=!3m1!4b1!4m2!4m1!3d-34.61!4d-58.41"),
    null,
  );
  assert.equal(parseMapsCoords("https://www.google.com/maps/search/canchas+f5/@-34.60,-58.40,14z"), null);
  assert.equal(parseMapsCoords("https://maps.google.com/?ll=-34.60,-58.40"), null);
});

test("revisión final: @ en un lugar o en la vista simple sigue valiendo", () => {
  assert.deepEqual(parseMapsCoords("https://www.google.com/maps/place/Club+X/@-34.60,-58.40,17z"), {
    lat: -34.6,
    lng: -58.4,
  });
  assert.deepEqual(parseMapsCoords("https://www.google.com.ar/maps/@-34.60,-58.40,17z"), { lat: -34.6, lng: -58.4 });
});

test("detalles: un puerto explícito no se pide", async () => {
  const { impl, calls } = fakeFetch({});
  assert.equal(await resolveMapsLink("https://maps.app.goo.gl:8443/abc", impl), null);
  assert.equal(calls.length, 0);
});

test("detalles: el cuerpo de cada respuesta se descarta", async () => {
  let cancelled = 0;
  const impl = async () => {
    const response = new Response("x", { status: 302, headers: { location: "https://www.google.com/maps/@-34.6,-58.4,17z" } });
    const original = response.body.cancel.bind(response.body);
    response.body.cancel = (reason) => {
      cancelled++;
      return original(reason);
    };
    return response;
  };
  assert.deepEqual(await resolveMapsLink("https://maps.app.goo.gl/abc", impl), { lat: -34.6, lng: -58.4 });
  assert.equal(cancelled, 1);
});
