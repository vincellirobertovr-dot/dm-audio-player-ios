/* Runtime fallbacks for the WebView shipped with Android 8/9. ES2017 syntax. */
(function () {
  if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function () {
    while (this.firstChild) this.removeChild(this.firstChild);
    for (var i = 0; i < arguments.length; i++) this.appendChild(typeof arguments[i] === 'string' ? document.createTextNode(arguments[i]) : arguments[i]);
  };
  if (!Array.prototype.flatMap) Array.prototype.flatMap = function (callback) {
    return Array.prototype.concat.apply([], this.map(callback));
  };
  function fetchWithTimeout(url, options, milliseconds) {
    options = Object.assign({}, options || {});
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    if (controller) options.signal = controller.signal;
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        if (controller) controller.abort();
        var error = new Error('Richiesta scaduta'); error.name = 'TimeoutError'; reject(error);
      }, milliseconds || 10000);
      fetch(url, options).then(function (response) {clearTimeout(timer); resolve(response);},
        function (error) {clearTimeout(timer); reject(error);});
    });
  }
  function decodeImage(image) {
    if (typeof image.decode === 'function') return image.decode();
    return new Promise(function (resolve, reject) {
      if (image.complete) {if (image.naturalWidth) resolve(); else reject(new Error('Immagine non valida')); return;}
      function cleanup() {image.removeEventListener('load', loaded);image.removeEventListener('error', failed);}
      function loaded() {cleanup();resolve();}
      function failed() {cleanup();reject(new Error('Immagine non disponibile'));}
      image.addEventListener('load', loaded);image.addEventListener('error', failed);
    });
  }
  if (!window.ResizeObserver) {
    window.ResizeObserver = function (callback) {this.callback = callback;this.items = [];this.timer = 0;};
    ResizeObserver.prototype.observe = function (element) {
      if (!this.items.some(function (item) {return item.element === element;})) this.items.push({element:element,width:-1,height:-1});
      var self = this;
      if (!this.timer) this.timer = setInterval(function () {
        var entries = [];
        self.items.forEach(function (item) {
          var width = item.element.clientWidth, height = item.element.clientHeight;
          if (width !== item.width || height !== item.height) {item.width = width;item.height = height;entries.push({target:item.element,contentRect:{width:width,height:height}});}
        });
        if (entries.length) self.callback(entries);
      }, 200);
    };
    ResizeObserver.prototype.disconnect = function () {clearInterval(this.timer);this.timer = 0;this.items = [];};
    ResizeObserver.prototype.unobserve = function (element) {this.items = this.items.filter(function (item) {return item.element !== element;});if (!this.items.length) this.disconnect();};
  }
  if (!Promise.prototype.finally) Promise.prototype.finally = function (callback) {
    return this.then(function (value) {return Promise.resolve(callback()).then(function () {return value;});},
      function (error) {return Promise.resolve(callback()).then(function () {throw error;});});
  };
  window.DMCompat = {fetchWithTimeout:fetchWithTimeout,decodeImage:decodeImage};
}());
