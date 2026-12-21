
/* Agri-Land Management service worker · Worker Khata cache fix */
"use strict";

var CACHE_VERSION = "farm-v11-worker-khata";

var CORE_ASSETS = [
  "./",
  "./index.html",
  "./upgrade.js",
  "./offline-bootstrap.js",
  "./finance-v2.js",
  "./agri-khata-cost-v1.js",
  "./ai-tools.js",
  "./ai/crop-knowledge-pk.json",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(function (cache) {
        return cache.addAll(CORE_ASSETS);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key.indexOf("farm-v") === 0 &&
                     key !== CACHE_VERSION;
            })
            .map(function (key) {
              return caches.delete(key);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;

  if (request.method !== "GET") return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for the app shell and application scripts.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE_VERSION).then(function (cache) {
              cache.put("./index.html", copy);
            });
            return response;
          }
          return caches.match("./index.html");
        })
        .catch(function () {
          return caches.match("./index.html");
        })
    );
    return;
  }

  var path = url.pathname;

  if (/\/(index\.html|upgrade\.js|offline-bootstrap\.js|finance-v2\.js|agri-khata-cost-v1\.js|ai-tools\.js|sw\.js)$/.test(path)) {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE_VERSION).then(function (cache) {
              cache.put(request, copy);
            });
            return response;
          }
          return caches.match(request);
        })
        .catch(function () {
          return caches.match(request);
        })
    );
    return;
  }

  // Cache-first for other static assets.
  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;

      return fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_VERSION).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      });
    })
  );
});
