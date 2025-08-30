(function () {
  "use strict";

  // Selector for the testable tile backgrounds (desktop + mobile).
  var SELECTOR =
    '.tile-categories__tile-types__item-background, .tile-categories__tile-types__item-background-mobile, [data-test-group="tile_categories.images"], [data-test-group="tile_categories.mobile_images"]';

  // Initialize on DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    setTimeout(init, 0);
  }

  function init() {
    // Process existing elements
    document.querySelectorAll(SELECTOR).forEach(processElement);

    // Listen for fast_background library event (supports jQuery-style and native CustomEvent)
    if (window.jQuery) {
      // jQuery event signature: $(document).trigger('fb_ev_img_load', [url]) or $(document).trigger('fb_ev_img_load', [element, url])
      window.jQuery(document).on("fb_ev_img_load", function (ev, arg1, arg2) {
        // If the event is triggered with element + url, handle that
        if (arg2) {
          finalizeByElement(arg1, arg2);
        } else {
          // Otherwise finalize any matching elements; arg1 may be a url string
          document
            .querySelectorAll(SELECTOR + ".fb_ev_img_load")
            .forEach(function (el) {
              finalizeElement(el, arg1);
            });
        }
        return false;
      });
    } else {
      // Native CustomEvent: expect detail to contain {url: '...', selector: '...'} or plain url string
      document.addEventListener("fb_ev_img_load", function (e) {
        var detail = e && e.detail;
        if (!detail) {
          // finalize any pending elements without a specific url
          document
            .querySelectorAll(SELECTOR + ".fb_ev_img_load")
            .forEach(function (el) {
              finalizeElement(el);
            });
          return;
        }
        if (typeof detail === "string") {
          document
            .querySelectorAll(SELECTOR + ".fb_ev_img_load")
            .forEach(function (el) {
              finalizeElement(el, detail);
            });
        } else if (detail.url && detail.selector) {
          document.querySelectorAll(detail.selector).forEach(function (el) {
            finalizeElement(el, detail.url);
          });
        } else if (detail.url) {
          document
            .querySelectorAll(SELECTOR + ".fb_ev_img_load")
            .forEach(function (el) {
              finalizeElement(el, detail.url);
            });
        }
      });
    }

    // Observe DOM for dynamically added nodes matching the selector
    var mo = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes &&
          m.addedNodes.forEach(function (node) {
            if (node.nodeType !== 1) return; // not ELEMENT_NODE
            if (node.matches && node.matches(SELECTOR)) processElement(node);
            node.querySelectorAll &&
              node.querySelectorAll(SELECTOR).forEach(processElement);
          });
      });
    });
    mo.observe(document.documentElement || document.body, {
      childList: true,
      subtree: true,
    });
  }

  // Ensures the element shows loader classes and starts preloading the image
  function processElement(el) {
    if (!el || el.getAttribute("data-fb-finalised") === "1") return;
    el.classList.add(
      "fast_background",
      "fast_background_animate",
      "fb_ev_img_load"
    );

    // Prepare fade-in: start hidden and ensure transition is present.
    try {
      // don't override layout if author already specified opacity in inline style
      if (!el.style.opacity) el.style.opacity = "0";
      // set a smooth opacity transition; preserve existing transition if present
      var existingTransition = el.style.transition || "";
      if (!/opacity/.test(existingTransition)) {
        el.style.transition =
          (existingTransition ? existingTransition + ", " : "") +
          "opacity 400ms ease";
      }
    } catch (e) {
      // ignore style errors
    }

    // Prefer explicit data-url attribute
    var url = el.getAttribute("data-url") || el.dataset.url || null;
    if (!url) {
      // If no data-url, maybe the library already set background-image via CSS; try to extract it
      var bg = getComputedStyle(el).backgroundImage;
      if (bg && bg !== "none") {
        url = bg.replace(/^url\(['"]?/, "").replace(/['"]?\)$/, "");
      }
    }

    if (!url) {
      // Nothing to load — remove animate but keep fast_background to indicate placeholder
      el.classList.remove("fast_background_animate");
      return;
    }

    // Preload using Image() to detect when the image is actually available
    var img = new Image();
    img.onload = function () {
      finalizeElement(el, url);
    };
    img.onerror = function () {
      // mark error and stop animation
      el.classList.remove("fast_background_animate");
      el.classList.add("fb_error");
    };
    img.src = url;
  }

  // Accept element (DOM node or selector string) and url; set inline background and cleanup classes
  function finalizeByElement(elementOrSelector, url) {
    var els = [];
    if (!elementOrSelector) return;
    if (typeof elementOrSelector === "string") {
      els = Array.from(document.querySelectorAll(elementOrSelector));
    } else if (elementOrSelector.nodeType === 1) {
      els = [elementOrSelector];
    } else if (elementOrSelector.jquery && elementOrSelector.length) {
      els = Array.from(elementOrSelector);
    }
    els.forEach(function (el) {
      finalizeElement(el, url);
    });
  }

  function finalizeElement(el, url) {
    try {
      if (!el) return;
      if (el.jquery) el = el[0];

      // Resolve URL: priority -> provided url, data-url, computed background
      var finalUrl =
        url || el.getAttribute("data-url") || el.dataset.url || null;
      if (!finalUrl) {
        var bg = getComputedStyle(el).backgroundImage || "";
        if (bg && bg.indexOf("url(") === 0)
          finalUrl = bg.replace(/^url\(['"]?/, "").replace(/['"]?\)$/, "");
      }
      if (!finalUrl) {
        // nothing to set
        el.classList.remove("fast_background_animate", "fb_ev_img_load");
        return;
      }

      // Write inline style ensuring the image is used by the element
      el.style.backgroundImage = 'url("' + finalUrl + '")';

      // Allow the browser one frame to apply the background, then fade in
      // Use two rAFs to ensure the style is applied before we change opacity
      (function doFade(node) {
        try {
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              node.style.opacity = "1";
              // cleanup classes after transition starts
              node.classList.remove(
                "fast_background",
                "fast_background_animate",
                "fb_ev_img_load"
              );
              node.setAttribute("data-fb-finalised", "1");
            });
          });
        } catch (e) {
          // fallback: apply immediately
          node.style.opacity = "1";
          node.classList.remove(
            "fast_background",
            "fast_background_animate",
            "fb_ev_img_load"
          );
          node.setAttribute("data-fb-finalised", "1");
        }
      })(el);
    } catch (err) {
      // don't break the page
      try {
        console.warn("fb-handler finalize error:", err && err.message);
      } catch (e) {}
    }
  }
})();
