"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // node_modules/zotero-plugin-toolkit/dist/chunk-Cl8Af3a2.js
  var __defProp2 = Object.defineProperty;
  var __export2 = (target, all) => {
    for (var name in all) __defProp2(target, name, {
      get: all[name],
      enumerable: true
    });
  };

  // node_modules/zotero-plugin-toolkit/dist/index.js
  var version = "5.1.0-beta.13";
  var DebugBridge = class DebugBridge2 {
    static version = 2;
    static passwordPref = "extensions.zotero.debug-bridge.password";
    get version() {
      return DebugBridge2.version;
    }
    _disableDebugBridgePassword;
    get disableDebugBridgePassword() {
      return this._disableDebugBridgePassword;
    }
    set disableDebugBridgePassword(value) {
      this._disableDebugBridgePassword = value;
    }
    get password() {
      return BasicTool.getZotero().Prefs.get(DebugBridge2.passwordPref, true);
    }
    set password(v) {
      BasicTool.getZotero().Prefs.set(DebugBridge2.passwordPref, v, true);
    }
    constructor() {
      this._disableDebugBridgePassword = false;
      this.initializeDebugBridge();
    }
    static setModule(instance) {
      if (!instance.debugBridge?.version || instance.debugBridge.version < DebugBridge2.version) instance.debugBridge = new DebugBridge2();
    }
    initializeDebugBridge() {
      const debugBridgeExtension = {
        noContent: true,
        doAction: async (uri) => {
          const Zotero$1 = BasicTool.getZotero();
          const window$1 = Zotero$1.getMainWindow();
          const uriString = uri.spec.split("//").pop();
          if (!uriString) return;
          const params = {};
          uriString.split("?").pop()?.split("&").forEach((p) => {
            params[p.split("=")[0]] = decodeURIComponent(p.split("=")[1]);
          });
          const skipPasswordCheck = toolkitGlobal_default.getInstance()?.debugBridge.disableDebugBridgePassword;
          let allowed = false;
          if (skipPasswordCheck) allowed = true;
          else if (typeof params.password === "undefined" && typeof this.password === "undefined") allowed = window$1.confirm(`External App ${params.app} wants to execute command without password.
Command:
${(params.run || params.file || "").slice(0, 100)}
If you do not know what it is, please click Cancel to deny.`);
          else allowed = this.password === params.password;
          if (allowed) {
            if (params.run) try {
              const AsyncFunction = Object.getPrototypeOf(async () => {
              }).constructor;
              const f = new AsyncFunction("Zotero,window", params.run);
              await f(Zotero$1, window$1);
            } catch (e) {
              Zotero$1.debug(e);
              window$1.console.log(e);
            }
            if (params.file) try {
              Services.scriptloader.loadSubScript(params.file, {
                Zotero: Zotero$1,
                window: window$1
              });
            } catch (e) {
              Zotero$1.debug(e);
              window$1.console.log(e);
            }
          }
        },
        newChannel(uri) {
          this.doAction(uri);
        }
      };
      Services.io.getProtocolHandler("zotero").wrappedJSObject._extensions["zotero://ztoolkit-debug"] = debugBridgeExtension;
    }
  };
  var PluginBridge = class PluginBridge2 {
    static version = 1;
    get version() {
      return PluginBridge2.version;
    }
    constructor() {
      this.initializePluginBridge();
    }
    static setModule(instance) {
      if (!instance.pluginBridge?.version || instance.pluginBridge.version < PluginBridge2.version) instance.pluginBridge = new PluginBridge2();
    }
    initializePluginBridge() {
      const { AddonManager } = _importESModule("resource://gre/modules/AddonManager.sys.mjs");
      const Zotero$1 = BasicTool.getZotero();
      const pluginBridgeExtension = {
        noContent: true,
        doAction: async (uri) => {
          try {
            const uriString = uri.spec.split("//").pop();
            if (!uriString) return;
            const params = {};
            uriString.split("?").pop()?.split("&").forEach((p) => {
              params[p.split("=")[0]] = decodeURIComponent(p.split("=")[1]);
            });
            if (params.action === "install" && params.url) {
              if (params.minVersion && Services.vc.compare(Zotero$1.version, params.minVersion) < 0 || params.maxVersion && Services.vc.compare(Zotero$1.version, params.maxVersion) > 0) throw new Error(`Plugin is not compatible with Zotero version ${Zotero$1.version}.The plugin requires Zotero version between ${params.minVersion} and ${params.maxVersion}.`);
              const addon2 = await AddonManager.getInstallForURL(params.url);
              if (addon2 && addon2.state === AddonManager.STATE_AVAILABLE) {
                addon2.install();
                hint("Plugin installed successfully.", true);
              } else throw new Error(`Plugin ${params.url} is not available.`);
            }
          } catch (e) {
            Zotero$1.logError(e);
            hint(e.message, false);
          }
        },
        newChannel(uri) {
          this.doAction(uri);
        }
      };
      Services.io.getProtocolHandler("zotero").wrappedJSObject._extensions["zotero://plugin"] = pluginBridgeExtension;
    }
  };
  function hint(content, success) {
    const progressWindow = new Zotero.ProgressWindow({ closeOnClick: true });
    progressWindow.changeHeadline("Plugin Toolkit");
    progressWindow.progress = new progressWindow.ItemProgress(success ? "chrome://zotero/skin/tick.png" : "chrome://zotero/skin/cross.png", content);
    progressWindow.progress.setProgress(100);
    progressWindow.show();
    progressWindow.startCloseTimer(5e3);
  }
  var ToolkitGlobal = class ToolkitGlobal2 {
    debugBridge;
    pluginBridge;
    prompt;
    currentWindow;
    constructor() {
      initializeModules(this);
      this.currentWindow = BasicTool.getZotero().getMainWindow();
    }
    /**
    * Get the global unique instance of `class ToolkitGlobal`.
    * @returns An instance of `ToolkitGlobal`.
    */
    static getInstance() {
      let _Zotero;
      try {
        if (typeof Zotero !== "undefined") _Zotero = Zotero;
        else _Zotero = BasicTool.getZotero();
      } catch {
      }
      if (!_Zotero) return void 0;
      let requireInit = false;
      if (!("_toolkitGlobal" in _Zotero)) {
        _Zotero._toolkitGlobal = new ToolkitGlobal2();
        requireInit = true;
      }
      const currentGlobal = _Zotero._toolkitGlobal;
      if (currentGlobal.currentWindow !== _Zotero.getMainWindow()) {
        checkWindowDependentModules(currentGlobal);
        requireInit = true;
      }
      if (requireInit) initializeModules(currentGlobal);
      return currentGlobal;
    }
  };
  function initializeModules(instance) {
    new BasicTool().log("Initializing ToolkitGlobal modules");
    setModule(instance, "prompt", {
      _ready: false,
      instance: void 0
    });
    DebugBridge.setModule(instance);
    PluginBridge.setModule(instance);
  }
  function setModule(instance, key, module) {
    if (!module) return;
    if (!instance[key]) instance[key] = module;
    for (const moduleKey in module) instance[key][moduleKey] ??= module[moduleKey];
  }
  function checkWindowDependentModules(instance) {
    instance.currentWindow = BasicTool.getZotero().getMainWindow();
    instance.prompt = void 0;
  }
  var toolkitGlobal_default = ToolkitGlobal;
  var BasicTool = class BasicTool2 {
    /**
    * configurations.
    */
    _basicOptions;
    _console;
    /**
    * @deprecated Use `patcherManager` instead.
    */
    patchSign = "zotero-plugin-toolkit@3.0.0";
    static _version = version;
    /**
    * Get version - checks subclass first, then falls back to parent
    */
    get _version() {
      return version;
    }
    get basicOptions() {
      return this._basicOptions;
    }
    /**
    *
    * @param data Pass an BasicTool instance to copy its options.
    */
    constructor(data) {
      this._basicOptions = {
        log: {
          _type: "toolkitlog",
          disableConsole: false,
          disableZLog: false,
          prefix: ""
        },
        get debug() {
          if (this._debug) return this._debug;
          this._debug = toolkitGlobal_default.getInstance()?.debugBridge || {
            disableDebugBridgePassword: false,
            password: ""
          };
          return this._debug;
        },
        api: { pluginID: "zotero-plugin-toolkit@windingwind.com" },
        listeners: {
          callbacks: {
            onMainWindowLoad: /* @__PURE__ */ new Set(),
            onMainWindowUnload: /* @__PURE__ */ new Set(),
            onPluginUnload: /* @__PURE__ */ new Set()
          },
          _mainWindow: void 0,
          _plugin: void 0
        }
      };
      try {
        if (typeof globalThis.ChromeUtils?.importESModule !== "undefined" || typeof globalThis.ChromeUtils?.import !== "undefined") {
          const { ConsoleAPI } = _importESModule("resource://gre/modules/Console.sys.mjs");
          this._console = new ConsoleAPI({ consoleID: `${this._basicOptions.api.pluginID}-${Date.now()}` });
        }
      } catch {
      }
      this.updateOptions(data);
    }
    getGlobal(k) {
      if (typeof globalThis[k] !== "undefined") return globalThis[k];
      const _Zotero = BasicTool2.getZotero();
      try {
        const window$1 = _Zotero.getMainWindow();
        switch (k) {
          case "Zotero":
          case "zotero":
            return _Zotero;
          case "window":
            return window$1;
          case "windows":
            return _Zotero.getMainWindows();
          case "document":
            return window$1.document;
          case "ZoteroPane":
          case "ZoteroPane_Local":
            return _Zotero.getActiveZoteroPane();
          default:
            return window$1[k];
        }
      } catch (e) {
        Zotero.logError(e);
      }
    }
    /**
    * If it's an XUL element
    * @param elem
    */
    isXULElement(elem) {
      return elem.namespaceURI === "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";
    }
    /**
    * Create an XUL element
    *
    * For Zotero 6, use `createElementNS`;
    *
    * For Zotero 7+, use `createXULElement`.
    * @param doc
    * @param type
    * @example
    * Create a `<menuitem>`:
    * ```ts
    * const compat = new ZoteroCompat();
    * const doc = compat.getWindow().document;
    * const elem = compat.createXULElement(doc, "menuitem");
    * ```
    */
    createXULElement(doc, type) {
      return doc.createXULElement(type);
    }
    /**
    * Output to both Zotero.debug and console.log
    * @param data e.g. string, number, object, ...
    */
    log(...data) {
      if (data.length === 0) return;
      let _Zotero;
      try {
        if (typeof Zotero !== "undefined") _Zotero = Zotero;
        else _Zotero = BasicTool2.getZotero();
      } catch {
      }
      let options;
      if (data[data.length - 1]?._type === "toolkitlog") options = data.pop();
      else options = this._basicOptions.log;
      try {
        if (options.prefix) data.splice(0, 0, options.prefix);
        if (!options.disableConsole) {
          let _console;
          if (typeof console !== "undefined") _console = console;
          else if (_Zotero) _console = _Zotero.getMainWindow()?.console;
          if (!_console) {
            if (!this._console) return;
            _console = this._console;
          }
          if (_console.groupCollapsed) _console.groupCollapsed(...data);
          else _console.group(...data);
          _console.trace();
          _console.groupEnd();
        }
        if (!options.disableZLog) {
          if (typeof _Zotero === "undefined") return;
          _Zotero.debug(data.map((d) => {
            try {
              return typeof d === "object" ? JSON.stringify(d) : String(d);
            } catch {
              _Zotero.debug(d);
              return "";
            }
          }).join("\n"));
        }
      } catch (e) {
        if (_Zotero) Zotero.logError(e);
        else console.error(e);
      }
    }
    /**
    * Patch a function
    * @deprecated Use {@link PatchHelper} instead.
    * @param object The owner of the function
    * @param funcSign The signature of the function(function name)
    * @param ownerSign The signature of patch owner to avoid patching again
    * @param patcher The new wrapper of the patched function
    */
    patch(object, funcSign, ownerSign, patcher) {
      if (object[funcSign][ownerSign]) throw new Error(`${String(funcSign)} re-patched`);
      this.log("patching", funcSign, `by ${ownerSign}`);
      object[funcSign] = patcher(object[funcSign]);
      object[funcSign][ownerSign] = true;
    }
    /**
    * Add a Zotero event listener callback
    * @param type Event type
    * @param callback Event callback
    */
    addListenerCallback(type, callback) {
      if (["onMainWindowLoad", "onMainWindowUnload"].includes(type)) this._ensureMainWindowListener();
      if (type === "onPluginUnload") this._ensurePluginListener();
      this._basicOptions.listeners.callbacks[type].add(callback);
    }
    /**
    * Remove a Zotero event listener callback
    * @param type Event type
    * @param callback Event callback
    */
    removeListenerCallback(type, callback) {
      this._basicOptions.listeners.callbacks[type].delete(callback);
      this._ensureRemoveListener();
    }
    /**
    * Remove all Zotero event listener callbacks when the last callback is removed.
    */
    _ensureRemoveListener() {
      const { listeners } = this._basicOptions;
      if (listeners._mainWindow && listeners.callbacks.onMainWindowLoad.size === 0 && listeners.callbacks.onMainWindowUnload.size === 0) {
        Services.wm.removeListener(listeners._mainWindow);
        delete listeners._mainWindow;
      }
      if (listeners._plugin && listeners.callbacks.onPluginUnload.size === 0) {
        Zotero.Plugins.removeObserver(listeners._plugin);
        delete listeners._plugin;
      }
    }
    /**
    * Ensure the main window listener is registered.
    */
    _ensureMainWindowListener() {
      if (this._basicOptions.listeners._mainWindow) return;
      const mainWindowListener = {
        onOpenWindow: (xulWindow) => {
          const domWindow = xulWindow.docShell.domWindow;
          const onload = async () => {
            domWindow.removeEventListener("load", onload, false);
            if (domWindow.location.href !== "chrome://zotero/content/zoteroPane.xhtml") return;
            for (const cbk of this._basicOptions.listeners.callbacks.onMainWindowLoad) try {
              cbk(domWindow);
            } catch (e) {
              this.log(e);
            }
          };
          domWindow.addEventListener("load", () => onload(), false);
        },
        onCloseWindow: async (xulWindow) => {
          const domWindow = xulWindow.docShell.domWindow;
          if (domWindow.location.href !== "chrome://zotero/content/zoteroPane.xhtml") return;
          for (const cbk of this._basicOptions.listeners.callbacks.onMainWindowUnload) try {
            cbk(domWindow);
          } catch (e) {
            this.log(e);
          }
        }
      };
      this._basicOptions.listeners._mainWindow = mainWindowListener;
      Services.wm.addListener(mainWindowListener);
    }
    /**
    * Ensure the plugin listener is registered.
    */
    _ensurePluginListener() {
      if (this._basicOptions.listeners._plugin) return;
      const pluginListener = { shutdown: (...args) => {
        for (const cbk of this._basicOptions.listeners.callbacks.onPluginUnload) try {
          cbk(...args);
        } catch (e) {
          this.log(e);
        }
      } };
      this._basicOptions.listeners._plugin = pluginListener;
      Zotero.Plugins.addObserver(pluginListener);
    }
    updateOptions(source) {
      if (!source) return this;
      if (source instanceof BasicTool2) this._basicOptions = source._basicOptions;
      else this._basicOptions = source;
      return this;
    }
    static getZotero() {
      if (typeof Zotero !== "undefined") return Zotero;
      const { Zotero: _Zotero } = ChromeUtils.importESModule("chrome://zotero/content/zotero.mjs");
      return _Zotero;
    }
  };
  var ManagerTool = class extends BasicTool {
    _ensureAutoUnregisterAll() {
      this.addListenerCallback("onPluginUnload", (params, _reason) => {
        if (params.id !== this.basicOptions.api.pluginID) return;
        this.unregisterAll();
      });
    }
  };
  function unregister(tools) {
    Object.values(tools).forEach((tool) => {
      if (tool instanceof ManagerTool || typeof tool?.unregisterAll === "function") tool.unregisterAll();
    });
  }
  function makeHelperTool(cls, options) {
    return new Proxy(cls, { construct(target, args) {
      const _origin = new cls(...args);
      if (_origin instanceof BasicTool) _origin.updateOptions(options);
      else _origin._version = BasicTool._version;
      return _origin;
    } });
  }
  function _importESModule(path) {
    if (typeof ChromeUtils.import === "undefined") return ChromeUtils.importESModule(path, { global: "contextual" });
    if (path.endsWith(".sys.mjs")) path = path.replace(/\.sys\.mjs$/, ".jsm");
    return ChromeUtils.import(path);
  }
  var ClipboardHelper = class extends BasicTool {
    transferable;
    clipboardService;
    filePath = "";
    constructor() {
      super();
      this.transferable = Components.classes["@mozilla.org/widget/transferable;1"].createInstance(Components.interfaces.nsITransferable);
      this.clipboardService = Components.classes["@mozilla.org/widget/clipboard;1"].getService(Components.interfaces.nsIClipboard);
      this.transferable.init(null);
    }
    addText(source, type = "text/plain") {
      const str = Components.classes["@mozilla.org/supports-string;1"].createInstance(Components.interfaces.nsISupportsString);
      str.data = source;
      if (type === "text/unicode") type = "text/plain";
      this.transferable.addDataFlavor(type);
      this.transferable.setTransferData(type, str, source.length * 2);
      return this;
    }
    addImage(source) {
      const parts = source.split(",");
      if (!parts[0].includes("base64")) return this;
      const mime = parts[0].match(/:(.*?);/)[1];
      const bstr = this.getGlobal("window").atob(parts[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) u8arr[n] = bstr.charCodeAt(n);
      const imgTools = Components.classes["@mozilla.org/image/tools;1"].getService(Components.interfaces.imgITools);
      let mimeType;
      let img;
      if (this.getGlobal("Zotero").platformMajorVersion >= 102) {
        img = imgTools.decodeImageFromArrayBuffer(u8arr.buffer, mime);
        mimeType = "application/x-moz-nativeimage";
      } else {
        mimeType = `image/png`;
        img = Components.classes["@mozilla.org/supports-interface-pointer;1"].createInstance(Components.interfaces.nsISupportsInterfacePointer);
        img.data = imgTools.decodeImageFromArrayBuffer(u8arr.buffer, mimeType);
      }
      this.transferable.addDataFlavor(mimeType);
      this.transferable.setTransferData(mimeType, img, 0);
      return this;
    }
    addFile(path) {
      const file = Components.classes["@mozilla.org/file/local;1"].createInstance(Components.interfaces.nsIFile);
      file.initWithPath(path);
      this.transferable.addDataFlavor("application/x-moz-file");
      this.transferable.setTransferData("application/x-moz-file", file);
      this.filePath = path;
      return this;
    }
    copy() {
      try {
        this.clipboardService.setData(this.transferable, null, Components.interfaces.nsIClipboard.kGlobalClipboard);
      } catch (e) {
        if (this.filePath && Zotero.isMac) Zotero.Utilities.Internal.exec(`/usr/bin/osascript`, [`-e`, `set the clipboard to POSIX file "${this.filePath}"`]);
        else throw e;
      }
      return this;
    }
  };
  var UITool = class extends BasicTool {
    get basicOptions() {
      return this._basicOptions;
    }
    /**
    * Store elements created with this instance
    *
    * @remarks
    * > What is this for?
    *
    * In bootstrap plugins, elements must be manually maintained and removed on exiting.
    *
    * This API does this for you.
    */
    elementCache;
    constructor(base) {
      super(base);
      this.elementCache = [];
      if (!this._basicOptions.ui) this._basicOptions.ui = {
        enableElementRecord: true,
        enableElementJSONLog: false,
        enableElementDOMLog: true
      };
    }
    /**
    * Remove all elements created by `createElement`.
    *
    * @remarks
    * > What is this for?
    *
    * In bootstrap plugins, elements must be manually maintained and removed on exiting.
    *
    * This API does this for you.
    */
    unregisterAll() {
      this.elementCache.forEach((e) => {
        try {
          e?.deref()?.remove();
        } catch (e$1) {
          this.log(e$1);
        }
      });
    }
    createElement(...args) {
      const doc = args[0];
      const tagName = args[1].toLowerCase();
      let props = args[2] || {};
      if (!tagName) return;
      if (typeof args[2] === "string") props = {
        namespace: args[2],
        enableElementRecord: args[3]
      };
      if (typeof props.enableElementJSONLog !== "undefined" && props.enableElementJSONLog || this.basicOptions.ui.enableElementJSONLog) this.log(props);
      props.properties = props.properties || props.directAttributes;
      props.children = props.children || props.subElementOptions;
      let elem;
      if (tagName === "fragment") {
        const fragElem = doc.createDocumentFragment();
        elem = fragElem;
      } else {
        let realElem = props.id && (props.checkExistenceParent ? props.checkExistenceParent : doc).querySelector(`#${props.id}`);
        if (realElem && props.ignoreIfExists) return realElem;
        if (realElem && props.removeIfExists) {
          realElem.remove();
          realElem = void 0;
        }
        if (props.customCheck && !props.customCheck(doc, props)) return void 0;
        if (!realElem || !props.skipIfExists) {
          let namespace = props.namespace;
          if (!namespace) {
            const mightHTML = HTMLElementTagNames.includes(tagName);
            const mightXUL = XULElementTagNames.includes(tagName);
            const mightSVG = SVGElementTagNames.includes(tagName);
            if (Number(mightHTML) + Number(mightXUL) + Number(mightSVG) > 1) this.log(`[Warning] Creating element ${tagName} with no namespace specified. Found multiply namespace matches.`);
            if (mightHTML) namespace = "html";
            else if (mightXUL) namespace = "xul";
            else if (mightSVG) namespace = "svg";
            else namespace = "html";
          }
          if (namespace === "xul") realElem = this.createXULElement(doc, tagName);
          else realElem = doc.createElementNS({
            html: "http://www.w3.org/1999/xhtml",
            svg: "http://www.w3.org/2000/svg"
          }[namespace], tagName);
          if (typeof props.enableElementRecord !== "undefined" ? props.enableElementRecord : this.basicOptions.ui.enableElementRecord) this.elementCache.push(new WeakRef(realElem));
        }
        if (props.id) realElem.id = props.id;
        if (props.styles && Object.keys(props.styles).length) Object.keys(props.styles).forEach((k) => {
          const v = props.styles[k];
          typeof v !== "undefined" && (realElem.style[k] = v);
        });
        if (props.properties && Object.keys(props.properties).length) Object.keys(props.properties).forEach((k) => {
          const v = props.properties[k];
          typeof v !== "undefined" && (realElem[k] = v);
        });
        if (props.attributes && Object.keys(props.attributes).length) Object.keys(props.attributes).forEach((k) => {
          const v = props.attributes[k];
          typeof v !== "undefined" && realElem.setAttribute(k, String(v));
        });
        if (props.classList?.length) realElem.classList.add(...props.classList);
        if (props.listeners?.length) props.listeners.forEach(({ type, listener, options }) => {
          listener && realElem.addEventListener(type, listener, options);
        });
        elem = realElem;
      }
      if (props.children?.length) {
        const subElements = props.children.map((childProps) => {
          childProps.namespace = childProps.namespace || props.namespace;
          return this.createElement(doc, childProps.tag, childProps);
        }).filter((e) => e);
        elem.append(...subElements);
      }
      if (typeof props.enableElementDOMLog !== "undefined" ? props.enableElementDOMLog : this.basicOptions.ui.enableElementDOMLog) this.log(elem);
      return elem;
    }
    /**
    * Append element(s) to a node.
    * @param properties See {@link ElementProps}
    * @param container The parent node to append to.
    * @returns A Node that is the appended child (aChild),
    *          except when aChild is a DocumentFragment,
    *          in which case the empty DocumentFragment is returned.
    */
    appendElement(properties, container) {
      return container.appendChild(this.createElement(container.ownerDocument, properties.tag, properties));
    }
    /**
    * Inserts a node before a reference node as a child of its parent node.
    * @param properties See {@link ElementProps}
    * @param referenceNode The node before which newNode is inserted.
    * @returns Node
    */
    insertElementBefore(properties, referenceNode) {
      if (referenceNode.parentNode) return referenceNode.parentNode.insertBefore(this.createElement(referenceNode.ownerDocument, properties.tag, properties), referenceNode);
      else this.log(`${referenceNode.tagName} has no parent, cannot insert ${properties.tag}`);
    }
    /**
    * Replace oldNode with a new one.
    * @param properties See {@link ElementProps}
    * @param oldNode The child to be replaced.
    * @returns The replaced Node. This is the same node as oldChild.
    */
    replaceElement(properties, oldNode) {
      if (oldNode.parentNode) return oldNode.parentNode.replaceChild(this.createElement(oldNode.ownerDocument, properties.tag, properties), oldNode);
      else this.log(`${oldNode.tagName} has no parent, cannot replace it with ${properties.tag}`);
    }
    /**
    * Parse XHTML to XUL fragment. For Zotero 6.
    *
    * To load preferences from a Zotero 7's `.xhtml`, use this method to parse it.
    * @param str xhtml raw text
    * @param entities dtd file list ("chrome://xxx.dtd")
    * @param defaultXUL true for default XUL namespace
    */
    parseXHTMLToFragment(str, entities = [], defaultXUL = true) {
      const parser = new DOMParser();
      const xulns = "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";
      const htmlns = "http://www.w3.org/1999/xhtml";
      const wrappedStr = `${entities.length ? `<!DOCTYPE bindings [ ${entities.reduce((preamble, url, index) => {
        return `${preamble}<!ENTITY % _dtd-${index} SYSTEM "${url}"> %_dtd-${index}; `;
      }, "")}]>` : ""}
      <html:div xmlns="${defaultXUL ? xulns : htmlns}"
          xmlns:xul="${xulns}" xmlns:html="${htmlns}">
      ${str}
      </html:div>`;
      this.log(wrappedStr, parser);
      const doc = parser.parseFromString(wrappedStr, "text/xml");
      this.log(doc);
      if (doc.documentElement.localName === "parsererror") throw new Error("not well-formed XHTML");
      const range = doc.createRange();
      range.selectNodeContents(doc.querySelector("div"));
      return range.extractContents();
    }
  };
  var HTMLElementTagNames = [
    "a",
    "abbr",
    "address",
    "area",
    "article",
    "aside",
    "audio",
    "b",
    "base",
    "bdi",
    "bdo",
    "blockquote",
    "body",
    "br",
    "button",
    "canvas",
    "caption",
    "cite",
    "code",
    "col",
    "colgroup",
    "data",
    "datalist",
    "dd",
    "del",
    "details",
    "dfn",
    "dialog",
    "div",
    "dl",
    "dt",
    "em",
    "embed",
    "fieldset",
    "figcaption",
    "figure",
    "footer",
    "form",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "head",
    "header",
    "hgroup",
    "hr",
    "html",
    "i",
    "iframe",
    "img",
    "input",
    "ins",
    "kbd",
    "label",
    "legend",
    "li",
    "link",
    "main",
    "map",
    "mark",
    "menu",
    "meta",
    "meter",
    "nav",
    "noscript",
    "object",
    "ol",
    "optgroup",
    "option",
    "output",
    "p",
    "picture",
    "pre",
    "progress",
    "q",
    "rp",
    "rt",
    "ruby",
    "s",
    "samp",
    "script",
    "section",
    "select",
    "slot",
    "small",
    "source",
    "span",
    "strong",
    "style",
    "sub",
    "summary",
    "sup",
    "table",
    "tbody",
    "td",
    "template",
    "textarea",
    "tfoot",
    "th",
    "thead",
    "time",
    "title",
    "tr",
    "track",
    "u",
    "ul",
    "var",
    "video",
    "wbr"
  ];
  var XULElementTagNames = [
    "action",
    "arrowscrollbox",
    "bbox",
    "binding",
    "bindings",
    "box",
    "broadcaster",
    "broadcasterset",
    "button",
    "browser",
    "checkbox",
    "caption",
    "colorpicker",
    "column",
    "columns",
    "commandset",
    "command",
    "conditions",
    "content",
    "deck",
    "description",
    "dialog",
    "dialogheader",
    "editor",
    "grid",
    "grippy",
    "groupbox",
    "hbox",
    "iframe",
    "image",
    "key",
    "keyset",
    "label",
    "listbox",
    "listcell",
    "listcol",
    "listcols",
    "listhead",
    "listheader",
    "listitem",
    "member",
    "menu",
    "menubar",
    "menuitem",
    "menulist",
    "menupopup",
    "menuseparator",
    "observes",
    "overlay",
    "page",
    "popup",
    "popupset",
    "preference",
    "preferences",
    "prefpane",
    "prefwindow",
    "progressmeter",
    "radio",
    "radiogroup",
    "resizer",
    "richlistbox",
    "richlistitem",
    "row",
    "rows",
    "rule",
    "script",
    "scrollbar",
    "scrollbox",
    "scrollcorner",
    "separator",
    "spacer",
    "splitter",
    "stack",
    "statusbar",
    "statusbarpanel",
    "stringbundle",
    "stringbundleset",
    "tab",
    "tabbrowser",
    "tabbox",
    "tabpanel",
    "tabpanels",
    "tabs",
    "template",
    "textnode",
    "textbox",
    "titlebar",
    "toolbar",
    "toolbarbutton",
    "toolbargrippy",
    "toolbaritem",
    "toolbarpalette",
    "toolbarseparator",
    "toolbarset",
    "toolbarspacer",
    "toolbarspring",
    "toolbox",
    "tooltip",
    "tree",
    "treecell",
    "treechildren",
    "treecol",
    "treecols",
    "treeitem",
    "treerow",
    "treeseparator",
    "triple",
    "vbox",
    "window",
    "wizard",
    "wizardpage"
  ];
  var SVGElementTagNames = [
    "a",
    "animate",
    "animateMotion",
    "animateTransform",
    "circle",
    "clipPath",
    "defs",
    "desc",
    "ellipse",
    "feBlend",
    "feColorMatrix",
    "feComponentTransfer",
    "feComposite",
    "feConvolveMatrix",
    "feDiffuseLighting",
    "feDisplacementMap",
    "feDistantLight",
    "feDropShadow",
    "feFlood",
    "feFuncA",
    "feFuncB",
    "feFuncG",
    "feFuncR",
    "feGaussianBlur",
    "feImage",
    "feMerge",
    "feMergeNode",
    "feMorphology",
    "feOffset",
    "fePointLight",
    "feSpecularLighting",
    "feSpotLight",
    "feTile",
    "feTurbulence",
    "filter",
    "foreignObject",
    "g",
    "image",
    "line",
    "linearGradient",
    "marker",
    "mask",
    "metadata",
    "mpath",
    "path",
    "pattern",
    "polygon",
    "polyline",
    "radialGradient",
    "rect",
    "script",
    "set",
    "stop",
    "style",
    "svg",
    "switch",
    "symbol",
    "text",
    "textPath",
    "title",
    "tspan",
    "use",
    "view"
  ];
  var DialogHelper = class extends UITool {
    /**
    * Passed to dialog window for data-binding and lifecycle controls. See {@link DialogHelper.setDialogData}
    */
    dialogData;
    /**
    * Dialog window instance
    */
    window;
    elementProps;
    /**
    * Create a dialog helper with row \* column grids.
    * @param row
    * @param column
    */
    constructor(row, column) {
      super();
      if (row <= 0 || column <= 0) throw new Error(`row and column must be positive integers.`);
      this.elementProps = {
        tag: "vbox",
        attributes: { flex: 1 },
        styles: {
          width: "100%",
          height: "100%"
        },
        children: []
      };
      for (let i = 0; i < Math.max(row, 1); i++) {
        this.elementProps.children.push({
          tag: "hbox",
          attributes: { flex: 1 },
          children: []
        });
        for (let j = 0; j < Math.max(column, 1); j++) this.elementProps.children[i].children.push({
          tag: "vbox",
          attributes: { flex: 1 },
          children: []
        });
      }
      this.elementProps.children.push({
        tag: "hbox",
        attributes: {
          flex: 0,
          pack: "end"
        },
        children: []
      });
      this.dialogData = {};
    }
    /**
    * Add a cell at (row, column). Index starts from 0.
    * @param row
    * @param column
    * @param elementProps Cell element props. See {@link ElementProps}
    * @param cellFlex If the cell is flex. Default true.
    */
    addCell(row, column, elementProps, cellFlex = true) {
      if (row >= this.elementProps.children.length || column >= this.elementProps.children[row].children.length) throw new Error(`Cell index (${row}, ${column}) is invalid, maximum (${this.elementProps.children.length}, ${this.elementProps.children[0].children.length})`);
      this.elementProps.children[row].children[column].children = [elementProps];
      this.elementProps.children[row].children[column].attributes.flex = cellFlex ? 1 : 0;
      return this;
    }
    /**
    * Add a control button to the bottom of the dialog.
    * @param label Button label
    * @param id Button id.
    * The corresponding id of the last button user clicks before window exit will be set to `dialogData._lastButtonId`.
    * @param options Options
    * @param [options.noClose] Don't close window when clicking this button.
    * @param [options.callback] Callback of button click event.
    */
    addButton(label, id, options = {}) {
      id = id || `btn-${Zotero.Utilities.randomString()}-${(/* @__PURE__ */ new Date()).getTime()}`;
      this.elementProps.children[this.elementProps.children.length - 1].children.push({
        tag: "vbox",
        styles: { margin: "10px" },
        children: [{
          tag: "button",
          namespace: "html",
          id,
          attributes: {
            type: "button",
            "data-l10n-id": label
          },
          properties: { innerHTML: label },
          listeners: [{
            type: "click",
            listener: (e) => {
              this.dialogData._lastButtonId = id;
              if (options.callback) options.callback(e);
              if (!options.noClose) this.window.close();
            }
          }]
        }]
      });
      return this;
    }
    /**
    * Dialog data.
    * @remarks
    * This object is passed to the dialog window.
    *
    * The control button id is in `dialogData._lastButtonId`;
    *
    * The data-binding values are in `dialogData`.
    * ```ts
    * interface DialogData {
    *   [key: string | number | symbol]: any;
    *   loadLock?: { promise: Promise<void>; resolve: () => void; isResolved: () => boolean }; // resolve after window load (auto-generated)
    *   loadCallback?: Function; // called after window load
    *   unloadLock?: { promise: Promise<void>; resolve: () => void }; // resolve after window unload (auto-generated)
    *   unloadCallback?: Function; // called after window unload
    *   beforeUnloadCallback?: Function; // called before window unload when elements are accessable.
    * }
    * ```
    * @param dialogData
    */
    setDialogData(dialogData) {
      this.dialogData = dialogData;
      return this;
    }
    /**
    * Open the dialog
    * @param title Window title
    * @param windowFeatures
    * @param windowFeatures.width Ignored if fitContent is `true`.
    * @param windowFeatures.height Ignored if fitContent is `true`.
    * @param windowFeatures.left
    * @param windowFeatures.top
    * @param windowFeatures.centerscreen Open window at the center of screen.
    * @param windowFeatures.resizable If window is resizable.
    * @param windowFeatures.fitContent Resize the window to content size after elements are loaded.
    * @param windowFeatures.noDialogMode Dialog mode window only has a close button. Set `true` to make maximize and minimize button visible.
    * @param windowFeatures.alwaysRaised Is the window always at the top.
    */
    open(title, windowFeatures = {
      centerscreen: true,
      resizable: true,
      fitContent: true
    }) {
      this.window = openDialog(this, `dialog-${Zotero.Utilities.randomString()}-${(/* @__PURE__ */ new Date()).getTime()}`, title, this.elementProps, this.dialogData, windowFeatures);
      return this;
    }
  };
  function openDialog(dialogHelper, targetId, title, elementProps, dialogData, windowFeatures = {
    centerscreen: true,
    resizable: true,
    fitContent: true
  }) {
    dialogData = dialogData || {};
    if (!dialogData.loadLock) {
      let loadResolve;
      let isLoadResolved = false;
      const loadPromise = new Promise((resolve) => {
        loadResolve = resolve;
      });
      loadPromise.then(() => {
        isLoadResolved = true;
      });
      dialogData.loadLock = {
        promise: loadPromise,
        resolve: loadResolve,
        isResolved: () => isLoadResolved
      };
    }
    if (!dialogData.unloadLock) {
      let unloadResolve;
      const unloadPromise = new Promise((resolve) => {
        unloadResolve = resolve;
      });
      dialogData.unloadLock = {
        promise: unloadPromise,
        resolve: unloadResolve
      };
    }
    let featureString = `resizable=${windowFeatures.resizable ? "yes" : "no"},`;
    if (windowFeatures.width || windowFeatures.height) featureString += `width=${windowFeatures.width || 100},height=${windowFeatures.height || 100},`;
    if (windowFeatures.left) featureString += `left=${windowFeatures.left},`;
    if (windowFeatures.top) featureString += `top=${windowFeatures.top},`;
    if (windowFeatures.centerscreen) featureString += "centerscreen,";
    if (windowFeatures.noDialogMode) featureString += "dialog=no,";
    if (windowFeatures.alwaysRaised) featureString += "alwaysRaised=yes,";
    const win = dialogHelper.getGlobal("openDialog")("about:blank", targetId || "_blank", featureString, dialogData);
    dialogData.loadLock?.promise.then(() => {
      win.document.head.appendChild(dialogHelper.createElement(win.document, "title", {
        properties: { innerText: title },
        attributes: { "data-l10n-id": title }
      }));
      let l10nFiles = dialogData.l10nFiles || [];
      if (typeof l10nFiles === "string") l10nFiles = [l10nFiles];
      l10nFiles.forEach((file) => {
        win.document.head.appendChild(dialogHelper.createElement(win.document, "link", { properties: {
          rel: "localization",
          href: file
        } }));
      });
      dialogHelper.appendElement({
        tag: "fragment",
        children: [
          {
            tag: "style",
            properties: { innerHTML: style }
          },
          {
            tag: "link",
            properties: {
              rel: "stylesheet",
              href: "chrome://global/skin/global.css"
            }
          },
          {
            tag: "link",
            properties: {
              rel: "stylesheet",
              href: "chrome://zotero-platform/content/zotero.css"
            }
          }
        ]
      }, win.document.head);
      replaceElement(elementProps, dialogHelper);
      win.document.body.appendChild(dialogHelper.createElement(win.document, "fragment", { children: [elementProps] }));
      Array.from(win.document.querySelectorAll("*[data-bind]")).forEach((elem) => {
        const bindKey = elem.getAttribute("data-bind");
        const bindAttr = elem.getAttribute("data-attr");
        const bindProp = elem.getAttribute("data-prop");
        if (bindKey && dialogData && dialogData[bindKey]) if (bindProp) elem[bindProp] = dialogData[bindKey];
        else elem.setAttribute(bindAttr || "value", dialogData[bindKey]);
      });
      if (windowFeatures.fitContent) setTimeout(() => {
        win.sizeToContent();
      }, 300);
      win.focus();
    }).then(() => {
      dialogData?.loadCallback && dialogData.loadCallback();
    });
    dialogData.unloadLock?.promise.then(() => {
      dialogData?.unloadCallback && dialogData.unloadCallback();
    });
    win.addEventListener("DOMContentLoaded", function onWindowLoad(_ev) {
      win.arguments[0]?.loadLock?.resolve();
      win.removeEventListener("DOMContentLoaded", onWindowLoad, false);
    }, false);
    win.addEventListener("beforeunload", function onWindowBeforeUnload(_ev) {
      Array.from(win.document.querySelectorAll("*[data-bind]")).forEach((elem) => {
        const dialogData$1 = this.window.arguments[0];
        const bindKey = elem.getAttribute("data-bind");
        const bindAttr = elem.getAttribute("data-attr");
        const bindProp = elem.getAttribute("data-prop");
        if (bindKey && dialogData$1) if (bindProp) dialogData$1[bindKey] = elem[bindProp];
        else dialogData$1[bindKey] = elem.getAttribute(bindAttr || "value");
      });
      this.window.removeEventListener("beforeunload", onWindowBeforeUnload, false);
      dialogData?.beforeUnloadCallback && dialogData.beforeUnloadCallback();
    });
    win.addEventListener("unload", function onWindowUnload(_ev) {
      if (!this.window.arguments[0]?.loadLock?.isResolved()) return;
      this.window.arguments[0]?.unloadLock?.resolve();
      this.window.removeEventListener("unload", onWindowUnload, false);
    });
    if (win.document.readyState === "complete") win.arguments[0]?.loadLock?.resolve();
    return win;
  }
  function replaceElement(elementProps, uiTool) {
    let checkChildren = true;
    if (elementProps.tag === "select") {
      let is140 = false;
      try {
        is140 = Number.parseInt(Services.appinfo.platformVersion.match(/^\d+/)[0]) >= 140;
      } catch {
        is140 = false;
      }
      if (!is140) {
        checkChildren = false;
        const customSelectProps = {
          tag: "div",
          classList: ["dropdown"],
          listeners: [{
            type: "mouseleave",
            listener: (ev) => {
              const select = ev.target.querySelector("select");
              select?.blur();
            }
          }],
          children: [Object.assign({}, elementProps, {
            tag: "select",
            listeners: [{
              type: "focus",
              listener: (ev) => {
                const select = ev.target;
                const dropdown = select.parentElement?.querySelector(".dropdown-content");
                dropdown && (dropdown.style.display = "block");
                select.setAttribute("focus", "true");
              }
            }, {
              type: "blur",
              listener: (ev) => {
                const select = ev.target;
                const dropdown = select.parentElement?.querySelector(".dropdown-content");
                dropdown && (dropdown.style.display = "none");
                select.removeAttribute("focus");
              }
            }]
          }), {
            tag: "div",
            classList: ["dropdown-content"],
            children: elementProps.children?.map((option) => ({
              tag: "p",
              attributes: { value: option.properties?.value },
              properties: { innerHTML: option.properties?.innerHTML || option.properties?.textContent },
              classList: ["dropdown-item"],
              listeners: [{
                type: "click",
                listener: (ev) => {
                  const select = ev.target.parentElement?.previousElementSibling;
                  select && (select.value = ev.target.getAttribute("value") || "");
                  select?.blur();
                }
              }]
            }))
          }]
        };
        for (const key in elementProps) delete elementProps[key];
        Object.assign(elementProps, customSelectProps);
      } else {
        const children = elementProps.children || [];
        const randomString = CSS.escape(`${Zotero.Utilities.randomString()}-${(/* @__PURE__ */ new Date()).getTime()}`);
        if (!elementProps.id) elementProps.id = `select-${randomString}`;
        const selectId = elementProps.id;
        const popupId = `popup-${randomString}`;
        const popup = uiTool.appendElement({
          tag: "menupopup",
          namespace: "xul",
          id: popupId,
          children: children.map((option) => ({
            tag: "menuitem",
            attributes: {
              value: option.properties?.value,
              label: option.properties?.innerHTML || option.properties?.textContent
            }
          })),
          listeners: [{
            type: "command",
            listener: (ev) => {
              if (ev.target?.tagName !== "menuitem") return;
              const select = uiTool.window.document.getElementById(selectId);
              const menuitem = ev.target;
              if (select) {
                select.value = menuitem.getAttribute("value") || "";
                select.blur();
              }
              popup.hidePopup();
            }
          }]
        }, uiTool.window.document.body);
        if (!elementProps.listeners) elementProps.listeners = [];
        elementProps.listeners.push(...[{
          type: "click",
          listener: (ev) => {
            const select = ev.target;
            const rect = select.getBoundingClientRect();
            let left = rect.left + uiTool.window.scrollX;
            let top = rect.bottom + uiTool.window.scrollY;
            if (uiTool.getGlobal("Zotero").isMac) {
              left += uiTool.window.screenLeft;
              top += uiTool.window.screenTop + rect.height;
            }
            fixMenuPopup(popup, uiTool);
            popup.openPopup(null, "", left, top, false, false);
            select.setAttribute("focus", "true");
          }
        }]);
      }
    } else if (elementProps.tag === "a") {
      const href = elementProps?.properties?.href || "";
      elementProps.properties ??= {};
      elementProps.properties.href = "javascript:void(0);";
      elementProps.attributes ??= {};
      elementProps.attributes["zotero-href"] = href;
      elementProps.listeners ??= [];
      elementProps.listeners.push({
        type: "click",
        listener: (ev) => {
          const href$1 = ev.target?.getAttribute("zotero-href");
          href$1 && uiTool.getGlobal("Zotero").launchURL(href$1);
        }
      });
      elementProps.classList ??= [];
      elementProps.classList.push("zotero-text-link");
    }
    if (checkChildren) elementProps.children?.forEach((child) => replaceElement(child, uiTool));
  }
  var style = `
html {
  color-scheme: light dark;
}
.zotero-text-link {
  -moz-user-focus: normal;
  color: -moz-nativehyperlinktext;
  text-decoration: underline;
  border: 1px solid transparent;
  cursor: pointer;
}
.dropdown {
  position: relative;
  display: inline-block;
}
.dropdown-content {
  display: none;
  position: absolute;
  background-color: var(--material-toolbar);
  min-width: 160px;
  box-shadow: 0px 0px 5px 0px rgba(0, 0, 0, 0.5);
  border-radius: 5px;
  padding: 5px 0 5px 0;
  z-index: 999;
}
.dropdown-item {
  margin: 0px;
  padding: 5px 10px 5px 10px;
}
.dropdown-item:hover {
  background-color: var(--fill-quinary);
}
`;
  function fixMenuPopup(popup, uiTool) {
    for (const item of popup.querySelectorAll("menuitem")) if (!item.innerHTML) uiTool.appendElement({
      tag: "fragment",
      children: [
        {
          tag: "image",
          namespace: "xul",
          classList: ["menu-icon"],
          attributes: { "aria-hidden": "true" }
        },
        {
          tag: "label",
          namespace: "xul",
          classList: ["menu-text"],
          properties: { value: item.getAttribute("label") || "" },
          attributes: {
            crop: "end",
            "aria-hidden": "true"
          }
        },
        {
          tag: "label",
          namespace: "xul",
          classList: ["menu-highlightable-text"],
          properties: { textContent: item.getAttribute("label") || "" },
          attributes: {
            crop: "end",
            "aria-hidden": "true"
          }
        },
        {
          tag: "label",
          namespace: "xul",
          classList: ["menu-accel"],
          attributes: { "aria-hidden": "true" }
        }
      ]
    }, item);
  }
  var FilePickerHelper = class extends BasicTool {
    title;
    mode;
    filters;
    suggestion;
    directory;
    window;
    filterMask;
    constructor(title, mode, filters, suggestion, window$1, filterMask, directory) {
      super();
      this.title = title;
      this.mode = mode;
      this.filters = filters;
      this.suggestion = suggestion;
      this.directory = directory;
      this.window = window$1;
      this.filterMask = filterMask;
    }
    async open() {
      const Backend = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs").FilePicker;
      const fp = new Backend();
      fp.init(this.window || this.getGlobal("window"), this.title, this.getMode(fp));
      for (const [label, ext] of this.filters || []) fp.appendFilter(label, ext);
      if (this.filterMask) fp.appendFilters(this.getFilterMask(fp));
      if (this.suggestion) fp.defaultString = this.suggestion;
      if (this.directory) fp.displayDirectory = this.directory;
      const userChoice = await fp.show();
      switch (userChoice) {
        case fp.returnOK:
        case fp.returnReplace:
          return this.mode === "multiple" ? fp.files : fp.file;
        default:
          return false;
      }
    }
    getMode(fp) {
      switch (this.mode) {
        case "open":
          return fp.modeOpen;
        case "save":
          return fp.modeSave;
        case "folder":
          return fp.modeGetFolder;
        case "multiple":
          return fp.modeOpenMultiple;
        default:
          return 0;
      }
    }
    getFilterMask(fp) {
      switch (this.filterMask) {
        case "all":
          return fp.filterAll;
        case "html":
          return fp.filterHTML;
        case "text":
          return fp.filterText;
        case "images":
          return fp.filterImages;
        case "xml":
          return fp.filterXML;
        case "apps":
          return fp.filterApps;
        case "urls":
          return fp.filterAllowURLs;
        case "audio":
          return fp.filterAudio;
        case "video":
          return fp.filterVideo;
        default:
          return 1;
      }
    }
  };
  var GuideHelper = class extends BasicTool {
    _steps = [];
    constructor() {
      super();
    }
    addStep(step) {
      this._steps.push(step);
      return this;
    }
    addSteps(steps) {
      this._steps.push(...steps);
      return this;
    }
    async show(doc) {
      if (!doc?.ownerGlobal) throw new Error("Document is required.");
      const guide = new Guide(doc.ownerGlobal);
      await guide.show(this._steps);
      const promise = new Promise((resolve) => {
        guide._panel.addEventListener("guide-finished", () => resolve(guide));
      });
      await promise;
      return guide;
    }
    async highlight(doc, step) {
      if (!doc?.ownerGlobal) throw new Error("Document is required.");
      const guide = new Guide(doc.ownerGlobal);
      await guide.show([step]);
      const promise = new Promise((resolve) => {
        guide._panel.addEventListener("guide-finished", () => resolve(guide));
      });
      await promise;
      return guide;
    }
  };
  var Guide = class {
    _window;
    _id = `guide-${Zotero.Utilities.randomString()}`;
    _panel;
    _header;
    _body;
    _footer;
    _progress;
    _closeButton;
    _prevButton;
    _nextButton;
    _steps;
    _noClose;
    _closed;
    _autoNext;
    _currentIndex;
    initialized;
    _cachedMasks = [];
    get content() {
      return this._window.MozXULElement.parseXULToFragment(`
      <panel id="${this._id}" class="guide-panel" type="arrow" align="top" noautohide="true">
          <html:div class="guide-panel-content">
              <html:div class="guide-panel-header"></html:div>
              <html:div class="guide-panel-body"></html:div>
              <html:div class="guide-panel-footer">
                  <html:div class="guide-panel-progress"></html:div>
                  <html:div class="guide-panel-buttons">
                      <button id="prev-button" class="guide-panel-button" hidden="true"></button>
                      <button id="next-button" class="guide-panel-button" hidden="true"></button>
                      <button id="close-button" class="guide-panel-button" hidden="true"></button>
                  </html:div>
              </html:div>
          </html:div>
          <html:style>
              .guide-panel {
                  background-color: var(--material-menu);
                  color: var(--fill-primary);
              }
              .guide-panel-content {
                  display: flex;
                  flex-direction: column;
                  padding: 0;
              }
              .guide-panel-header {
                  font-size: 1.2em;
                  font-weight: bold;
                  margin-bottom: 10px;
              }
              .guide-panel-header:empty {
                display: none;
              }
              .guide-panel-body {
                  align-items: center;
                  display: flex;
                  flex-direction: column;
                  white-space: pre-wrap;
              }
              .guide-panel-body:empty {
                display: none;
              }
              .guide-panel-footer {
                  display: flex;
                  flex-direction: row;
                  align-items: center;
                  justify-content: space-between;
                  margin-top: 10px;
              }
              .guide-panel-progress {
                  font-size: 0.8em;
              }
              .guide-panel-buttons {
                  display: flex;
                  flex-direction: row;
                  flex-grow: 1;
                  justify-content: flex-end;
              }
          </html:style>
      </panel>
  `);
    }
    get currentStep() {
      if (!this._steps) return void 0;
      return this._steps[this._currentIndex];
    }
    get currentTarget() {
      const step = this.currentStep;
      if (!step?.element) return void 0;
      let elem;
      if (typeof step.element === "function") elem = step.element();
      else if (typeof step.element === "string") elem = this._window.document.querySelector(step.element);
      else if (!step.element) elem = this._window.document.documentElement || void 0;
      else elem = step.element;
      return elem;
    }
    get hasNext() {
      return this._steps && this._currentIndex < this._steps.length - 1;
    }
    get hasPrevious() {
      return this._steps && this._currentIndex > 0;
    }
    get hookProps() {
      return {
        config: this.currentStep,
        state: {
          step: this._currentIndex,
          steps: this._steps,
          controller: this
        }
      };
    }
    get panel() {
      return this._panel;
    }
    constructor(win) {
      this._window = win;
      this._noClose = false;
      this._closed = false;
      this._autoNext = true;
      this._currentIndex = 0;
      const doc = win.document;
      const content = this.content;
      if (content) doc.documentElement?.append(doc.importNode(content, true));
      this._panel = doc.querySelector(`#${this._id}`);
      this._header = this._panel.querySelector(".guide-panel-header");
      this._body = this._panel.querySelector(".guide-panel-body");
      this._footer = this._panel.querySelector(".guide-panel-footer");
      this._progress = this._panel.querySelector(".guide-panel-progress");
      this._closeButton = this._panel.querySelector("#close-button");
      this._prevButton = this._panel.querySelector("#prev-button");
      this._nextButton = this._panel.querySelector("#next-button");
      this._closeButton.addEventListener("click", async () => {
        if (this.currentStep?.onCloseClick) await this.currentStep.onCloseClick(this.hookProps);
        this.abort();
      });
      this._prevButton.addEventListener("click", async () => {
        if (this.currentStep?.onPrevClick) await this.currentStep.onPrevClick(this.hookProps);
        this.movePrevious();
      });
      this._nextButton.addEventListener("click", async () => {
        if (this.currentStep?.onNextClick) await this.currentStep.onNextClick(this.hookProps);
        this.moveNext();
      });
      this._panel.addEventListener("popupshown", this._handleShown.bind(this));
      this._panel.addEventListener("popuphidden", this._handleHidden.bind(this));
      this._window.addEventListener("resize", this._centerPanel);
    }
    async show(steps) {
      if (steps) {
        this._steps = steps;
        this._currentIndex = 0;
      }
      const index = this._currentIndex;
      this._noClose = false;
      this._closed = false;
      this._autoNext = true;
      const step = this.currentStep;
      if (!step) return;
      const elem = this.currentTarget;
      if (step.onBeforeRender) {
        await step.onBeforeRender(this.hookProps);
        if (index !== this._currentIndex) {
          await this.show();
          return;
        }
      }
      if (step.onMask) step.onMask({ mask: (_e) => this._createMask(_e) });
      else this._createMask(elem);
      let x;
      let y = 0;
      let position = step.position || "after_start";
      if (position === "center") {
        position = "overlap";
        x = this._window.innerWidth / 2;
        y = this._window.innerHeight / 2;
      }
      this._panel.openPopup(elem, step.position || "after_start", x, y, false, false);
    }
    hide() {
      this._panel.hidePopup();
    }
    abort() {
      this._closed = true;
      this.hide();
      this._steps = void 0;
    }
    moveTo(stepIndex) {
      if (!this._steps) {
        this.hide();
        return;
      }
      if (stepIndex < 0) stepIndex = 0;
      if (!this._steps[stepIndex]) {
        this._currentIndex = this._steps.length;
        this.hide();
        return;
      }
      this._autoNext = false;
      this._noClose = true;
      this.hide();
      this._noClose = false;
      this._autoNext = true;
      this._currentIndex = stepIndex;
      this.show();
    }
    moveNext() {
      this.moveTo(this._currentIndex + 1);
    }
    movePrevious() {
      this.moveTo(this._currentIndex - 1);
    }
    _handleShown() {
      if (!this._steps) return;
      const step = this.currentStep;
      if (!step) return;
      this._header.innerHTML = step.title || "";
      this._body.innerHTML = step.description || "";
      this._panel.querySelectorAll(".guide-panel-button").forEach((elem) => {
        elem.hidden = true;
        elem.disabled = false;
      });
      let showButtons = step.showButtons;
      if (!showButtons) {
        showButtons = [];
        if (this.hasPrevious) showButtons.push("prev");
        if (this.hasNext) showButtons.push("next");
        else showButtons.push("close");
      }
      if (showButtons?.length) showButtons.forEach((btn) => {
        this._panel.querySelector(`#${btn}-button`).hidden = false;
      });
      if (step.disableButtons) step.disableButtons.forEach((btn) => {
        this._panel.querySelector(`#${btn}-button`).disabled = true;
      });
      if (step.showProgress) {
        this._progress.hidden = false;
        this._progress.textContent = step.progressText || `${this._currentIndex + 1}/${this._steps.length}`;
      } else this._progress.hidden = true;
      this._closeButton.label = step.closeBtnText || "Done";
      this._nextButton.label = step.nextBtnText || "Next";
      this._prevButton.label = step.prevBtnText || "Previous";
      if (step.onRender) step.onRender(this.hookProps);
      if (step.position === "center") {
        this._centerPanel();
        this._window.setTimeout(this._centerPanel, 10);
      }
    }
    async _handleHidden() {
      this._removeMask();
      this._header.innerHTML = "";
      this._body.innerHTML = "";
      this._progress.textContent = "";
      if (!this._steps) return;
      const step = this.currentStep;
      if (step && step.onExit) await step.onExit(this.hookProps);
      if (!this._noClose && (this._closed || !this.hasNext)) {
        this._panel.dispatchEvent(new this._window.CustomEvent("guide-finished"));
        this._panel.remove();
        this._window.removeEventListener("resize", this._centerPanel);
        return;
      }
      if (this._autoNext) this.moveNext();
    }
    _centerPanel = () => {
      const win = this._window;
      this._panel.moveTo(win.screenX + win.innerWidth / 2 - this._panel.clientWidth / 2, win.screenY + win.innerHeight / 2 - this._panel.clientHeight / 2);
    };
    _createMask(targetElement) {
      const doc = targetElement?.ownerDocument || this._window.document;
      const NS = "http://www.w3.org/2000/svg";
      const svg = doc.createElementNS(NS, "svg");
      svg.id = "guide-panel-mask";
      svg.style.position = "fixed";
      svg.style.top = "0";
      svg.style.left = "0";
      svg.style.width = "100%";
      svg.style.height = "100%";
      svg.style.zIndex = "9999";
      const mask = doc.createElementNS(NS, "mask");
      mask.id = "mask";
      const fullRect = doc.createElementNS(NS, "rect");
      fullRect.setAttribute("x", "0");
      fullRect.setAttribute("y", "0");
      fullRect.setAttribute("width", "100%");
      fullRect.setAttribute("height", "100%");
      fullRect.setAttribute("fill", "white");
      mask.appendChild(fullRect);
      if (targetElement) {
        const rect = targetElement.getBoundingClientRect();
        const targetRect = doc.createElementNS(NS, "rect");
        targetRect.setAttribute("x", rect.left.toString());
        targetRect.setAttribute("y", rect.top.toString());
        targetRect.setAttribute("width", rect.width.toString());
        targetRect.setAttribute("height", rect.height.toString());
        targetRect.setAttribute("fill", "black");
        mask.appendChild(targetRect);
      }
      const maskedRect = doc.createElementNS(NS, "rect");
      maskedRect.setAttribute("x", "0");
      maskedRect.setAttribute("y", "0");
      maskedRect.setAttribute("width", "100%");
      maskedRect.setAttribute("height", "100%");
      maskedRect.setAttribute("mask", "url(#mask)");
      maskedRect.setAttribute("opacity", "0.7");
      svg.appendChild(mask);
      svg.appendChild(maskedRect);
      this._cachedMasks.push(new WeakRef(svg));
      doc.documentElement?.appendChild(svg);
    }
    _removeMask() {
      this._cachedMasks.forEach((ref) => {
        const mask = ref.deref();
        if (mask) mask.remove();
      });
      this._cachedMasks = [];
    }
  };
  var LargePrefHelper = class extends BasicTool {
    keyPref;
    valuePrefPrefix;
    innerObj;
    hooks;
    /**
    *
    * @param keyPref The preference name for storing the keys of the data.
    * @param valuePrefPrefix The preference name prefix for storing the values of the data.
    * @param hooks Hooks for parsing the values of the data.
    * - `afterGetValue`: A function that takes the value of the data as input and returns the parsed value.
    * - `beforeSetValue`: A function that takes the key and value of the data as input and returns the parsed key and value.
    * If `hooks` is `"default"`, no parsing will be done.
    * If `hooks` is `"parser"`, the values will be parsed as JSON.
    * If `hooks` is an object, the values will be parsed by the hooks.
    */
    constructor(keyPref, valuePrefPrefix, hooks = "default") {
      super();
      this.keyPref = keyPref;
      this.valuePrefPrefix = valuePrefPrefix;
      if (hooks === "default") this.hooks = defaultHooks;
      else if (hooks === "parser") this.hooks = parserHooks;
      else this.hooks = {
        ...defaultHooks,
        ...hooks
      };
      this.innerObj = {};
    }
    /**
    * Get the object that stores the data.
    * @returns The object that stores the data.
    */
    asObject() {
      return this.constructTempObj();
    }
    /**
    * Get the Map that stores the data.
    * @returns The Map that stores the data.
    */
    asMapLike() {
      const mapLike = {
        get: (key) => this.getValue(key),
        set: (key, value) => {
          this.setValue(key, value);
          return mapLike;
        },
        has: (key) => this.hasKey(key),
        delete: (key) => this.deleteKey(key),
        clear: () => {
          for (const key of this.getKeys()) this.deleteKey(key);
        },
        forEach: (callback) => {
          return this.constructTempMap().forEach(callback);
        },
        get size() {
          return this._this.getKeys().length;
        },
        entries: () => {
          return this.constructTempMap().values();
        },
        keys: () => {
          const keys = this.getKeys();
          return keys[Symbol.iterator]();
        },
        values: () => {
          return this.constructTempMap().values();
        },
        [Symbol.iterator]: () => {
          return this.constructTempMap()[Symbol.iterator]();
        },
        [Symbol.toStringTag]: "MapLike",
        _this: this
      };
      return mapLike;
    }
    /**
    * Get the keys of the data.
    * @returns The keys of the data.
    */
    getKeys() {
      const rawKeys = Zotero.Prefs.get(this.keyPref, true);
      const keys = rawKeys ? JSON.parse(rawKeys) : [];
      for (const key of keys) {
        const value = "placeholder";
        this.innerObj[key] = value;
      }
      return keys;
    }
    /**
    * Set the keys of the data.
    * @param keys The keys of the data.
    */
    setKeys(keys) {
      keys = [...new Set(keys.filter((key) => key))];
      Zotero.Prefs.set(this.keyPref, JSON.stringify(keys), true);
      for (const key of keys) {
        const value = "placeholder";
        this.innerObj[key] = value;
      }
    }
    /**
    * Get the value of a key.
    * @param key The key of the data.
    * @returns The value of the key.
    */
    getValue(key) {
      const value = Zotero.Prefs.get(`${this.valuePrefPrefix}${key}`, true);
      if (typeof value === "undefined") return;
      const { value: newValue } = this.hooks.afterGetValue({ value });
      this.innerObj[key] = newValue;
      return newValue;
    }
    /**
    * Set the value of a key.
    * @param key The key of the data.
    * @param value The value of the key.
    */
    setValue(key, value) {
      const { key: newKey, value: newValue } = this.hooks.beforeSetValue({
        key,
        value
      });
      this.setKey(newKey);
      Zotero.Prefs.set(`${this.valuePrefPrefix}${newKey}`, newValue, true);
      this.innerObj[newKey] = newValue;
    }
    /**
    * Check if a key exists.
    * @param key The key of the data.
    * @returns Whether the key exists.
    */
    hasKey(key) {
      return this.getKeys().includes(key);
    }
    /**
    * Add a key.
    * @param key The key of the data.
    */
    setKey(key) {
      const keys = this.getKeys();
      if (!keys.includes(key)) {
        keys.push(key);
        this.setKeys(keys);
      }
    }
    /**
    * Delete a key.
    * @param key The key of the data.
    */
    deleteKey(key) {
      const keys = this.getKeys();
      const index = keys.indexOf(key);
      if (index > -1) {
        keys.splice(index, 1);
        delete this.innerObj[key];
        this.setKeys(keys);
      }
      Zotero.Prefs.clear(`${this.valuePrefPrefix}${key}`, true);
      return true;
    }
    constructTempObj() {
      return new Proxy(this.innerObj, {
        get: (target, prop, receiver) => {
          this.getKeys();
          if (typeof prop === "string" && prop in target) this.getValue(prop);
          return Reflect.get(target, prop, receiver);
        },
        set: (target, p, newValue, receiver) => {
          if (typeof p === "string") {
            if (newValue === void 0) {
              this.deleteKey(p);
              return true;
            }
            this.setValue(p, newValue);
            return true;
          }
          return Reflect.set(target, p, newValue, receiver);
        },
        has: (target, p) => {
          this.getKeys();
          return Reflect.has(target, p);
        },
        deleteProperty: (target, p) => {
          if (typeof p === "string") {
            this.deleteKey(p);
            return true;
          }
          return Reflect.deleteProperty(target, p);
        }
      });
    }
    constructTempMap() {
      const map = /* @__PURE__ */ new Map();
      for (const key of this.getKeys()) map.set(key, this.getValue(key));
      return map;
    }
  };
  var defaultHooks = {
    afterGetValue: ({ value }) => ({ value }),
    beforeSetValue: ({ key, value }) => ({
      key,
      value
    })
  };
  var parserHooks = {
    afterGetValue: ({ value }) => {
      try {
        value = JSON.parse(value);
      } catch {
        return { value };
      }
      return { value };
    },
    beforeSetValue: ({ key, value }) => {
      value = JSON.stringify(value);
      return {
        key,
        value
      };
    }
  };
  var PatchHelper = class extends BasicTool {
    options;
    constructor() {
      super();
      this.options = void 0;
    }
    setData(options) {
      this.options = options;
      const Zotero$1 = this.getGlobal("Zotero");
      const { target, funcSign, patcher } = options;
      const origin = target[funcSign];
      this.log("patching ", funcSign);
      target[funcSign] = function(...args) {
        if (options.enabled) try {
          return patcher(origin).apply(this, args);
        } catch (e) {
          Zotero$1.logError(e);
        }
        return origin.apply(this, args);
      };
      return this;
    }
    enable() {
      if (!this.options) throw new Error("No patch data set");
      this.options.enabled = true;
      return this;
    }
    disable() {
      if (!this.options) throw new Error("No patch data set");
      this.options.enabled = false;
      return this;
    }
  };
  var icons = {
    success: "chrome://zotero/skin/tick.png",
    fail: "chrome://zotero/skin/cross.png"
  };
  var ProgressWindowHelper = class {
    win;
    lines;
    closeTime;
    /**
    *
    * @param header window header
    * @param options
    * @param options.window
    * @param options.closeOnClick
    * @param options.closeTime
    * @param options.closeOtherProgressWindows
    */
    constructor(header, options = {
      closeOnClick: true,
      closeTime: 5e3
    }) {
      this.win = new (BasicTool.getZotero()).ProgressWindow(options);
      this.lines = [];
      this.closeTime = options.closeTime || 5e3;
      this.win.changeHeadline(header);
      if (options.closeOtherProgressWindows) BasicTool.getZotero().ProgressWindowSet.closeAll();
    }
    /**
    * Create a new line
    * @param options
    * @param options.type
    * @param options.icon
    * @param options.text
    * @param options.progress
    * @param options.idx
    */
    createLine(options) {
      const icon = this.getIcon(options.type, options.icon);
      const line = new this.win.ItemProgress(icon || "", options.text || "");
      if (typeof options.progress === "number") line.setProgress(options.progress);
      this.lines.push(line);
      this.updateIcons();
      return this;
    }
    /**
    * Change the line content
    * @param options
    * @param options.type
    * @param options.icon
    * @param options.text
    * @param options.progress
    * @param options.idx
    */
    changeLine(options) {
      if (this.lines?.length === 0) return this;
      const idx = typeof options.idx !== "undefined" && options.idx >= 0 && options.idx < this.lines.length ? options.idx : 0;
      const icon = this.getIcon(options.type, options.icon);
      if (icon) this.lines[idx].setItemTypeAndIcon(icon);
      options.text && this.lines[idx].setText(options.text);
      typeof options.progress === "number" && this.lines[idx].setProgress(options.progress);
      this.updateIcons();
      return this;
    }
    show(closeTime = void 0) {
      this.win.show();
      typeof closeTime !== "undefined" && (this.closeTime = closeTime);
      if (this.closeTime && this.closeTime > 0) this.win.startCloseTimer(this.closeTime);
      setTimeout(this.updateIcons.bind(this), 50);
      return this;
    }
    /**
    * Set custom icon uri for progress window
    * @param key
    * @param uri
    */
    static setIconURI(key, uri) {
      icons[key] = uri;
    }
    getIcon(type, defaultIcon) {
      return type && type in icons ? icons[type] : defaultIcon;
    }
    updateIcons() {
      try {
        this.lines.forEach((line) => {
          const box = line._image;
          const icon = box.dataset.itemType;
          if (icon && !box.style.backgroundImage.includes("progress_arcs")) box.style.backgroundImage = `url(${box.dataset.itemType})`;
        });
      } catch {
      }
    }
    changeHeadline(text, icon, postText) {
      this.win.changeHeadline(text, icon, postText);
      return this;
    }
    addLines(labels, icons$1) {
      this.win.addLines(labels, icons$1);
      return this;
    }
    addDescription(text) {
      this.win.addDescription(text);
      return this;
    }
    startCloseTimer(ms, requireMouseOver) {
      this.win.startCloseTimer(ms, requireMouseOver);
      return this;
    }
    close() {
      this.win.close();
      return this;
    }
  };
  var VirtualizedTableHelper = class extends BasicTool {
    props;
    localeStrings;
    containerId;
    treeInstance;
    window;
    React;
    ReactDOM;
    VirtualizedTable;
    IntlProvider;
    constructor(win) {
      super();
      this.window = win;
      const Zotero$1 = this.getGlobal("Zotero");
      const _require = win.require;
      this.React = _require("react");
      this.ReactDOM = _require("react-dom");
      this.VirtualizedTable = _require("components/virtualized-table");
      this.IntlProvider = _require("react-intl").IntlProvider;
      this.props = {
        id: `vtable-${Zotero$1.Utilities.randomString()}-${(/* @__PURE__ */ new Date()).getTime()}`,
        getRowCount: () => 0
      };
      this.localeStrings = Zotero$1.Intl.strings;
    }
    setProp(...args) {
      if (args.length === 1) Object.assign(this.props, args[0]);
      else if (args.length === 2) this.props[args[0]] = args[1];
      return this;
    }
    /**
    * Set locale strings, which replaces the table header's label if matches. Default it's `Zotero.Intl.strings`
    * @param localeStrings
    */
    setLocale(localeStrings) {
      Object.assign(this.localeStrings, localeStrings);
      return this;
    }
    /**
    * Set container element id that the table will be rendered on.
    * @param id element id
    */
    setContainerId(id) {
      this.containerId = id;
      return this;
    }
    /**
    * Render the table.
    * @param selectId Which row to select after rendering
    * @param onfulfilled callback after successfully rendered
    * @param onrejected callback after rendering with error
    */
    render(selectId, onfulfilled, onrejected) {
      const refreshSelection = () => {
        this.treeInstance.invalidate();
        if (typeof selectId !== "undefined" && selectId >= 0) this.treeInstance.selection.select(selectId);
        else this.treeInstance.selection.clearSelection();
      };
      if (!this.treeInstance) new Promise((resolve) => {
        const vtableProps = Object.assign({}, this.props, { ref: (ref) => {
          this.treeInstance = ref;
          resolve(void 0);
        } });
        if (vtableProps.getRowData && !vtableProps.renderItem) Object.assign(vtableProps, { renderItem: this.VirtualizedTable.makeRowRenderer(vtableProps.getRowData) });
        const elem = this.React.createElement(this.IntlProvider, {
          locale: Zotero.locale,
          messages: Zotero.Intl.strings
        }, this.React.createElement(this.VirtualizedTable, vtableProps));
        const container = this.window.document.getElementById(this.containerId);
        this.ReactDOM.createRoot(container).render(elem);
      }).then(() => {
        this.getGlobal("setTimeout")(() => {
          refreshSelection();
        });
      }).then(onfulfilled, onrejected);
      else refreshSelection();
      return this;
    }
  };
  var FieldHookManager = class extends ManagerTool {
    data = {
      getField: {},
      setField: {},
      isFieldOfBase: {}
    };
    patchHelpers = {
      getField: new PatchHelper(),
      setField: new PatchHelper(),
      isFieldOfBase: new PatchHelper()
    };
    constructor(base) {
      super(base);
      const _thisHelper = this;
      for (const type of Object.keys(this.patchHelpers)) {
        const helper = this.patchHelpers[type];
        helper.setData({
          target: this.getGlobal("Zotero").Item.prototype,
          funcSign: type,
          patcher: (original) => function(field2, ...args) {
            const originalThis = this;
            const handler = _thisHelper.data[type][field2];
            if (typeof handler === "function") try {
              return handler(field2, args[0], args[1], originalThis, original);
            } catch (e) {
              return field2 + String(e);
            }
            return original.apply(originalThis, [field2, ...args]);
          },
          enabled: true
        });
      }
    }
    register(type, field2, hook) {
      this.data[type][field2] = hook;
    }
    unregister(type, field2) {
      delete this.data[type][field2];
    }
    unregisterAll() {
      this.data.getField = {};
      this.data.setField = {};
      this.data.isFieldOfBase = {};
      this.patchHelpers.getField.disable();
      this.patchHelpers.setField.disable();
      this.patchHelpers.isFieldOfBase.disable();
    }
  };
  var wait_exports = {};
  __export2(wait_exports, {
    waitForReader: () => waitForReader,
    waitUntil: () => waitUntil,
    waitUntilAsync: () => waitUntilAsync,
    waitUtilAsync: () => waitUtilAsync
  });
  var basicTool = new BasicTool();
  function waitUntil(condition, callback, interval = 100, timeout = 1e4) {
    const start = Date.now();
    const intervalId = basicTool.getGlobal("setInterval")(() => {
      if (condition()) {
        basicTool.getGlobal("clearInterval")(intervalId);
        callback();
      } else if (Date.now() - start > timeout) basicTool.getGlobal("clearInterval")(intervalId);
    }, interval);
  }
  var waitUtilAsync = waitUntilAsync;
  function waitUntilAsync(condition, interval = 100, timeout = 1e4) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const intervalId = basicTool.getGlobal("setInterval")(() => {
        if (condition()) {
          basicTool.getGlobal("clearInterval")(intervalId);
          resolve();
        } else if (Date.now() - start > timeout) {
          basicTool.getGlobal("clearInterval")(intervalId);
          reject(/* @__PURE__ */ new Error("timeout"));
        }
      }, interval);
    });
  }
  async function waitForReader(reader) {
    await reader._initPromise;
    await reader._lastView.initializedPromise;
    if (reader.type === "pdf") await reader._lastView._iframeWindow.PDFViewerApplication.initializedPromise;
  }
  var KeyboardManager = class extends ManagerTool {
    _keyboardCallbacks = /* @__PURE__ */ new Set();
    _cachedKey;
    id;
    constructor(base) {
      super(base);
      this.id = `kbd-${Zotero.Utilities.randomString()}`;
      this._ensureAutoUnregisterAll();
      this.addListenerCallback("onMainWindowLoad", this.initKeyboardListener);
      this.addListenerCallback("onMainWindowUnload", this.unInitKeyboardListener);
      this.initReaderKeyboardListener();
      for (const win of Zotero.getMainWindows()) this.initKeyboardListener(win);
    }
    /**
    * Register a keyboard event listener.
    * @param callback The callback function.
    */
    register(callback) {
      this._keyboardCallbacks.add(callback);
    }
    /**
    * Unregister a keyboard event listener.
    * @param callback The callback function.
    */
    unregister(callback) {
      this._keyboardCallbacks.delete(callback);
    }
    /**
    * Unregister all keyboard event listeners.
    */
    unregisterAll() {
      this._keyboardCallbacks.clear();
      this.removeListenerCallback("onMainWindowLoad", this.initKeyboardListener);
      this.removeListenerCallback("onMainWindowUnload", this.unInitKeyboardListener);
      for (const win of Zotero.getMainWindows()) this.unInitKeyboardListener(win);
    }
    initKeyboardListener = this._initKeyboardListener.bind(this);
    unInitKeyboardListener = this._unInitKeyboardListener.bind(this);
    initReaderKeyboardListener() {
      Zotero.Reader.registerEventListener("renderToolbar", (event) => this.addReaderKeyboardCallback(event), this._basicOptions.api.pluginID);
      Zotero.Reader._readers.forEach((reader) => this.addReaderKeyboardCallback({ reader }));
    }
    async addReaderKeyboardCallback(event) {
      const reader = event.reader;
      const initializedKey = `_ztoolkitKeyboard${this.id}Initialized`;
      await waitForReader(reader);
      if (!reader._iframeWindow) return;
      if (reader._iframeWindow[initializedKey]) return;
      this._initKeyboardListener(reader._iframeWindow);
      waitUntil(() => !Components.utils.isDeadWrapper(reader._internalReader) && reader._internalReader?._primaryView?._iframeWindow, () => this._initKeyboardListener(reader._internalReader._primaryView?._iframeWindow));
      reader._iframeWindow[initializedKey] = true;
    }
    _initKeyboardListener(win) {
      if (!win) return;
      win.addEventListener("keydown", this.triggerKeydown);
      win.addEventListener("keyup", this.triggerKeyup);
    }
    _unInitKeyboardListener(win) {
      if (!win) return;
      win.removeEventListener("keydown", this.triggerKeydown);
      win.removeEventListener("keyup", this.triggerKeyup);
    }
    triggerKeydown = (e) => {
      if (!this._cachedKey) this._cachedKey = new KeyModifier(e);
      else this._cachedKey.merge(new KeyModifier(e), { allowOverwrite: false });
      this.dispatchCallback(e, { type: "keydown" });
    };
    triggerKeyup = async (e) => {
      if (!this._cachedKey) return;
      const currentShortcut = new KeyModifier(this._cachedKey);
      this._cachedKey = void 0;
      this.dispatchCallback(e, {
        keyboard: currentShortcut,
        type: "keyup"
      });
    };
    dispatchCallback(...args) {
      this._keyboardCallbacks.forEach((cbk) => cbk(...args));
    }
  };
  var KeyModifier = class KeyModifier2 {
    accel = false;
    shift = false;
    control = false;
    meta = false;
    alt = false;
    key = "";
    useAccel = false;
    constructor(raw, options) {
      this.useAccel = options?.useAccel || false;
      if (typeof raw === "undefined") {
      } else if (typeof raw === "string") {
        raw = raw || "";
        raw = this.unLocalized(raw);
        this.accel = raw.includes("accel");
        this.shift = raw.includes("shift");
        this.control = raw.includes("control");
        this.meta = raw.includes("meta");
        this.alt = raw.includes("alt");
        this.key = raw.replace(/(accel|shift|control|meta|alt|[ ,\-])/g, "").toLocaleLowerCase();
        if (!this.key && (raw.includes(",,") || raw === ",")) this.key = ",";
      } else if (raw instanceof KeyModifier2) this.merge(raw, { allowOverwrite: true });
      else {
        if (options?.useAccel) if (Zotero.isMac) this.accel = raw.metaKey;
        else this.accel = raw.ctrlKey;
        this.shift = raw.shiftKey;
        this.control = raw.ctrlKey;
        this.meta = raw.metaKey;
        this.alt = raw.altKey;
        if (![
          "Shift",
          "Meta",
          "Ctrl",
          "Alt",
          "Control"
        ].includes(raw.key)) this.key = raw.key;
      }
    }
    /**
    * Merge another KeyModifier into this one.
    * @param newMod the new KeyModifier
    * @param options
    * @param options.allowOverwrite
    * @returns KeyModifier
    */
    merge(newMod, options) {
      const allowOverwrite = options?.allowOverwrite || false;
      this.mergeAttribute("accel", newMod.accel, allowOverwrite);
      this.mergeAttribute("shift", newMod.shift, allowOverwrite);
      this.mergeAttribute("control", newMod.control, allowOverwrite);
      this.mergeAttribute("meta", newMod.meta, allowOverwrite);
      this.mergeAttribute("alt", newMod.alt, allowOverwrite);
      this.mergeAttribute("key", newMod.key, allowOverwrite);
      return this;
    }
    /**
    * Check if the current KeyModifier equals to another KeyModifier.
    * @param newMod the new KeyModifier
    * @returns true if equals
    */
    equals(newMod) {
      if (typeof newMod === "string") newMod = new KeyModifier2(newMod);
      if (this.shift !== newMod.shift || this.alt !== newMod.alt || this.key.toLowerCase() !== newMod.key.toLowerCase()) return false;
      if (this.accel || newMod.accel) {
        if (Zotero.isMac) {
          if ((this.accel || this.meta) !== (newMod.accel || newMod.meta) || this.control !== newMod.control) return false;
        } else if ((this.accel || this.control) !== (newMod.accel || newMod.control) || this.meta !== newMod.meta) return false;
      } else if (this.control !== newMod.control || this.meta !== newMod.meta) return false;
      return true;
    }
    /**
    * Get the raw string representation of the KeyModifier.
    */
    getRaw() {
      const enabled = [];
      this.accel && enabled.push("accel");
      this.shift && enabled.push("shift");
      this.control && enabled.push("control");
      this.meta && enabled.push("meta");
      this.alt && enabled.push("alt");
      this.key && enabled.push(this.key);
      return enabled.join(",");
    }
    /**
    * Get the localized string representation of the KeyModifier.
    */
    getLocalized() {
      const raw = this.getRaw();
      if (Zotero.isMac) return raw.replaceAll("control", "\u2303").replaceAll("alt", "\u2325").replaceAll("shift", "\u21E7").replaceAll("meta", "\u2318");
      else return raw.replaceAll("control", "Ctrl").replaceAll("alt", "Alt").replaceAll("shift", "Shift").replaceAll("meta", "Win");
    }
    /**
    * Get the un-localized string representation of the KeyModifier.
    */
    unLocalized(raw) {
      if (Zotero.isMac) return raw.replaceAll("\u2303", "control").replaceAll("\u2325", "alt").replaceAll("\u21E7", "shift").replaceAll("\u2318", "meta");
      else return raw.replaceAll("Ctrl", "control").replaceAll("Alt", "alt").replaceAll("Shift", "shift").replaceAll("Win", "meta");
    }
    mergeAttribute(attribute, value, allowOverwrite) {
      if (allowOverwrite || !this[attribute]) this[attribute] = value;
    }
  };
  var MenuManager = class extends ManagerTool {
    ui;
    constructor(base) {
      super(base);
      this.ui = new UITool(this);
    }
    /**
    * Insert an menu item/menu(with popup)/menuseprator into a menupopup
    * @remarks
    * options:
    * ```ts
    * export interface MenuitemOptions {
    *   tag: "menuitem" | "menu" | "menuseparator";
    *   id?: string;
    *   label?: string;
    *   // data url (chrome://xxx.png) or base64 url (data:image/png;base64,xxx)
    *   icon?: string;
    *   class?: string;
    *   styles?: { [key: string]: string };
    *   hidden?: boolean;
    *   disabled?: boolean;
    *   oncommand?: string;
    *   commandListener?: EventListenerOrEventListenerObject;
    *   // Attributes below are used when type === "menu"
    *   popupId?: string;
    *   onpopupshowing?: string;
    *   subElementOptions?: Array<MenuitemOptions>;
    * }
    * ```
    * @param menuPopup
    * @param options
    * @param insertPosition
    * @param anchorElement The menuitem will be put before/after `anchorElement`. If not set, put at start/end of the menupopup.
    * @example
    * Insert menuitem with icon into item menupopup
    * ```ts
    * // base64 or chrome:// url
    * const menuIcon = "chrome://addontemplate/content/icons/favicon@0.5x.png";
    * ztoolkit.Menu.register("item", {
    *   tag: "menuitem",
    *   id: "zotero-itemmenu-addontemplate-test",
    *   label: "Addon Template: Menuitem",
    *   oncommand: "alert('Hello World! Default Menuitem.')",
    *   icon: menuIcon,
    * });
    * ```
    * @example
    * Insert menu into file menupopup
    * ```ts
    * ztoolkit.Menu.register(
    *   "menuFile",
    *   {
    *     tag: "menu",
    *     label: "Addon Template: Menupopup",
    *     subElementOptions: [
    *       {
    *         tag: "menuitem",
    *         label: "Addon Template",
    *         oncommand: "alert('Hello World! Sub Menuitem.')",
    *       },
    *     ],
    *   },
    *   "before",
    *   Zotero.getMainWindow().document.querySelector(
    *     "#zotero-itemmenu-addontemplate-test"
    *   )
    * );
    * ```
    */
    register(menuPopup, options, insertPosition = "after", anchorElement) {
      let popup;
      if (typeof menuPopup === "string") popup = this.getGlobal("document").querySelector(MenuSelector[menuPopup]);
      else popup = menuPopup;
      if (!popup) return false;
      const doc = popup.ownerDocument;
      const genMenuElement = (menuitemOption) => {
        const elementOption = {
          tag: menuitemOption.tag,
          id: menuitemOption.id,
          namespace: "xul",
          attributes: {
            label: menuitemOption.label || "",
            hidden: Boolean(menuitemOption.hidden),
            disabled: Boolean(menuitemOption.disabled),
            class: menuitemOption.class || "",
            oncommand: menuitemOption.oncommand || ""
          },
          classList: menuitemOption.classList,
          styles: menuitemOption.styles || {},
          listeners: [],
          children: []
        };
        if (menuitemOption.icon) {
          if (!this.getGlobal("Zotero").isMac) if (menuitemOption.tag === "menu") elementOption.attributes.class += " menu-iconic";
          else elementOption.attributes.class += " menuitem-iconic";
          elementOption.styles["list-style-image"] = `url(${menuitemOption.icon})`;
        }
        if (menuitemOption.commandListener) elementOption.listeners?.push({
          type: "command",
          listener: menuitemOption.commandListener
        });
        if (menuitemOption.tag === "menuitem") {
          elementOption.attributes.type = menuitemOption.type || "";
          elementOption.attributes.checked = menuitemOption.checked || false;
        }
        const menuItem = this.ui.createElement(doc, menuitemOption.tag, elementOption);
        if (menuitemOption.isHidden || menuitemOption.getVisibility) popup?.addEventListener("popupshowing", async (ev) => {
          let hidden;
          if (menuitemOption.isHidden) hidden = await menuitemOption.isHidden(menuItem, ev);
          else if (menuitemOption.getVisibility) {
            const visible = await menuitemOption.getVisibility(menuItem, ev);
            hidden = typeof visible === "undefined" ? void 0 : !visible;
          }
          if (typeof hidden === "undefined") return;
          if (hidden) menuItem.setAttribute("hidden", "true");
          else menuItem.removeAttribute("hidden");
        });
        if (menuitemOption.isDisabled) popup?.addEventListener("popupshowing", async (ev) => {
          const disabled = await menuitemOption.isDisabled(menuItem, ev);
          if (typeof disabled === "undefined") return;
          if (disabled) menuItem.setAttribute("disabled", "true");
          else menuItem.removeAttribute("disabled");
        });
        if ((menuitemOption.tag === "menuitem" || menuitemOption.tag === "menuseparator") && menuitemOption.onShowing) popup?.addEventListener("popupshowing", async (ev) => {
          await menuitemOption.onShowing(menuItem, ev);
        });
        if (menuitemOption.tag === "menu") {
          const subPopup = this.ui.createElement(doc, "menupopup", {
            id: menuitemOption.popupId,
            attributes: { onpopupshowing: menuitemOption.onpopupshowing || "" }
          });
          menuitemOption.children?.forEach((childOption) => {
            subPopup.append(genMenuElement(childOption));
          });
          menuItem.append(subPopup);
        }
        return menuItem;
      };
      const topMenuItem = genMenuElement(options);
      if (popup.childElementCount) {
        if (!anchorElement) anchorElement = insertPosition === "after" ? popup.lastElementChild : popup.firstElementChild;
        anchorElement[insertPosition](topMenuItem);
      } else popup.appendChild(topMenuItem);
    }
    unregister(menuId) {
      this.getGlobal("document").querySelector(`#${menuId}`)?.remove();
    }
    unregisterAll() {
      this.ui.unregisterAll();
    }
  };
  var MenuSelector = /* @__PURE__ */ (function(MenuSelector$1) {
    MenuSelector$1["menuFile"] = "#menu_FilePopup";
    MenuSelector$1["menuEdit"] = "#menu_EditPopup";
    MenuSelector$1["menuView"] = "#menu_viewPopup";
    MenuSelector$1["menuGo"] = "#menu_goPopup";
    MenuSelector$1["menuTools"] = "#menu_ToolsPopup";
    MenuSelector$1["menuHelp"] = "#menu_HelpPopup";
    MenuSelector$1["collection"] = "#zotero-collectionmenu";
    MenuSelector$1["item"] = "#zotero-itemmenu";
    return MenuSelector$1;
  })(MenuSelector || {});
  var Prompt = class {
    ui;
    base;
    get document() {
      return this.base.getGlobal("document");
    }
    /**
    * Record the last text entered
    */
    lastInputText = "";
    /**
    * Default text
    */
    defaultText = {
      placeholder: "Select a command...",
      empty: "No commands found."
    };
    /**
    * It controls the max line number of commands displayed in `commandsNode`.
    */
    maxLineNum = 12;
    /**
    * It controls the max number of suggestions.
    */
    maxSuggestionNum = 100;
    /**
    * The top-level HTML div node of `Prompt`
    */
    promptNode;
    /**
    * The HTML input node of `Prompt`.
    */
    inputNode;
    /**
    * Save all commands registered by all addons.
    */
    commands = [];
    /**
    * Initialize `Prompt` but do not create UI.
    */
    constructor() {
      this.base = new BasicTool();
      this.ui = new UITool();
      this.initializeUI();
    }
    /**
    * Initialize `Prompt` UI and then bind events on it.
    */
    initializeUI() {
      this.addStyle();
      this.createHTML();
      this.initInputEvents();
      this.registerShortcut();
    }
    createHTML() {
      this.promptNode = this.ui.createElement(this.document, "div", {
        styles: { display: "none" },
        children: [{
          tag: "div",
          styles: {
            position: "fixed",
            left: "0",
            top: "0",
            backgroundColor: "transparent",
            width: "100%",
            height: "100%"
          },
          listeners: [{
            type: "click",
            listener: () => {
              this.promptNode.style.display = "none";
            }
          }]
        }]
      });
      this.promptNode.appendChild(this.ui.createElement(this.document, "div", {
        id: `zotero-plugin-toolkit-prompt`,
        classList: ["prompt-container"],
        children: [
          {
            tag: "div",
            classList: ["input-container"],
            children: [{
              tag: "input",
              classList: ["prompt-input"],
              attributes: {
                type: "text",
                placeholder: this.defaultText.placeholder
              }
            }, {
              tag: "div",
              classList: ["cta"]
            }]
          },
          {
            tag: "div",
            classList: ["commands-containers"]
          },
          {
            tag: "div",
            classList: ["instructions"],
            children: [
              {
                tag: "div",
                classList: ["instruction"],
                children: [{
                  tag: "span",
                  classList: ["key"],
                  properties: { innerText: "\u2191\u2193" }
                }, {
                  tag: "span",
                  properties: { innerText: "to navigate" }
                }]
              },
              {
                tag: "div",
                classList: ["instruction"],
                children: [{
                  tag: "span",
                  classList: ["key"],
                  properties: { innerText: "enter" }
                }, {
                  tag: "span",
                  properties: { innerText: "to trigger" }
                }]
              },
              {
                tag: "div",
                classList: ["instruction"],
                children: [{
                  tag: "span",
                  classList: ["key"],
                  properties: { innerText: "esc" }
                }, {
                  tag: "span",
                  properties: { innerText: "to exit" }
                }]
              }
            ]
          }
        ]
      }));
      this.inputNode = this.promptNode.querySelector("input");
      this.document.documentElement.appendChild(this.promptNode);
    }
    /**
    * Show commands in a new `commandsContainer`
    * All other `commandsContainer` is hidden
    * @param commands Command[]
    * @param clear remove all `commandsContainer` if true
    */
    showCommands(commands, clear = false) {
      if (clear) this.promptNode.querySelectorAll(".commands-container").forEach((e) => e.remove());
      this.inputNode.placeholder = this.defaultText.placeholder;
      const commandsContainer = this.createCommandsContainer();
      for (const command of commands) {
        try {
          if (!command.name || command.when && !command.when()) continue;
        } catch {
          continue;
        }
        commandsContainer.appendChild(this.createCommandNode(command));
      }
    }
    /**
    * Create a `commandsContainer` div element, append to `commandsContainer` and hide others.
    * @returns commandsNode
    */
    createCommandsContainer() {
      const commandsContainer = this.ui.createElement(this.document, "div", { classList: ["commands-container"] });
      this.promptNode.querySelectorAll(".commands-container").forEach((e) => {
        e.style.display = "none";
      });
      this.promptNode.querySelector(".commands-containers").appendChild(commandsContainer);
      return commandsContainer;
    }
    /**
    * Return current displayed `commandsContainer`
    * @returns
    */
    getCommandsContainer() {
      return [...Array.from(this.promptNode.querySelectorAll(".commands-container"))].find((e) => {
        return e.style.display !== "none";
      });
    }
    /**
    * Create a command item for `Prompt` UI.
    * @param command
    * @returns
    */
    createCommandNode(command) {
      const commandNode = this.ui.createElement(this.document, "div", {
        classList: ["command"],
        children: [{
          tag: "div",
          classList: ["content"],
          children: [{
            tag: "div",
            classList: ["name"],
            children: [{
              tag: "span",
              properties: { innerText: command.name }
            }]
          }, {
            tag: "div",
            classList: ["aux"],
            children: command.label ? [{
              tag: "span",
              classList: ["label"],
              properties: { innerText: command.label }
            }] : []
          }]
        }],
        listeners: [{
          type: "mousemove",
          listener: () => {
            this.selectItem(commandNode);
          }
        }, {
          type: "click",
          listener: async () => {
            await this.execCallback(command.callback);
          }
        }]
      });
      commandNode.command = command;
      return commandNode;
    }
    /**
    * Called when `enter` key is pressed.
    */
    trigger() {
      [...Array.from(this.promptNode.querySelectorAll(".commands-container"))].find((e) => e.style.display !== "none").querySelector(".selected").click();
    }
    /**
    * Called when `escape` key is pressed.
    */
    exit() {
      this.inputNode.placeholder = this.defaultText.placeholder;
      if (this.promptNode.querySelectorAll(".commands-containers .commands-container").length >= 2) {
        this.promptNode.querySelector(".commands-container:last-child").remove();
        const commandsContainer = this.promptNode.querySelector(".commands-container:last-child");
        commandsContainer.style.display = "";
        commandsContainer.querySelectorAll(".commands").forEach((e) => e.style.display = "flex");
        this.inputNode.focus();
      } else this.promptNode.style.display = "none";
    }
    async execCallback(callback) {
      if (Array.isArray(callback)) this.showCommands(callback);
      else await callback(this);
    }
    /**
    * Match suggestions for user's entered text.
    */
    async showSuggestions(inputText) {
      const _w = /[\u2000-\u206F\u2E00-\u2E7F\\'!"#$%&()*+,\-./:;<=>?@[\]^_`{|}~]/;
      const jw = /\s/;
      const Ww = /[\u0F00-\u0FFF\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF66-\uFF9F]/;
      function Yw(e$1, t, n, i) {
        if (e$1.length === 0) return 0;
        let r = 0;
        r -= Math.max(0, e$1.length - 1), r -= i / 10;
        const o = e$1[0][0];
        return r -= (e$1[e$1.length - 1][1] - o + 1 - t) / 100, r -= o / 1e3, r -= n / 1e4;
      }
      function $w(e$1, t, n, i) {
        if (e$1.length === 0) return null;
        for (var r = n.toLowerCase(), o = 0, a = 0, s = [], l = 0; l < e$1.length; l++) {
          const c = e$1[l];
          const u = r.indexOf(c, a);
          if (u === -1) return null;
          const h = n.charAt(u);
          if (u > 0 && !_w.test(h) && !Ww.test(h)) {
            const p = n.charAt(u - 1);
            if (h.toLowerCase() !== h && p.toLowerCase() !== p || h.toUpperCase() !== h && !_w.test(p) && !jw.test(p) && !Ww.test(p)) if (i) {
              if (u !== a) {
                a += c.length, l--;
                continue;
              }
            } else o += 1;
          }
          if (s.length === 0) s.push([u, u + c.length]);
          else {
            const d = s[s.length - 1];
            d[1] < u ? s.push([u, u + c.length]) : d[1] = u + c.length;
          }
          a = u + c.length;
        }
        return {
          matches: s,
          score: Yw(s, t.length, r.length, o)
        };
      }
      function Gw(e$1) {
        for (var t = e$1.toLowerCase(), n = [], i = 0, r = 0; r < t.length; r++) {
          const o = t.charAt(r);
          jw.test(o) ? (i !== r && n.push(t.substring(i, r)), i = r + 1) : (_w.test(o) || Ww.test(o)) && (i !== r && n.push(t.substring(i, r)), n.push(o), i = r + 1);
        }
        return i !== t.length && n.push(t.substring(i, t.length)), {
          query: e$1,
          tokens: n,
          fuzzy: t.split("")
        };
      }
      function Xw(e$1, t) {
        if (e$1.query === "") return {
          score: 0,
          matches: []
        };
        const n = $w(e$1.tokens, e$1.query, t, false);
        return n || $w(e$1.fuzzy, e$1.query, t, true);
      }
      const e = Gw(inputText);
      let container = this.getCommandsContainer();
      if (container.classList.contains("suggestions")) this.exit();
      if (inputText.trim() == "") return true;
      const suggestions = [];
      this.getCommandsContainer().querySelectorAll(".command").forEach((commandNode) => {
        const spanNode = commandNode.querySelector(".name span");
        const spanText = spanNode.innerText;
        const res = Xw(e, spanText);
        if (res) {
          commandNode = this.createCommandNode(commandNode.command);
          let spanHTML = "";
          let i = 0;
          for (let j = 0; j < res.matches.length; j++) {
            const [start, end] = res.matches[j];
            if (start > i) spanHTML += spanText.slice(i, start);
            spanHTML += `<span class="highlight">${spanText.slice(start, end)}</span>`;
            i = end;
          }
          if (i < spanText.length) spanHTML += spanText.slice(i, spanText.length);
          commandNode.querySelector(".name span").innerHTML = spanHTML;
          suggestions.push({
            score: res.score,
            commandNode
          });
        }
      });
      if (suggestions.length > 0) {
        suggestions.sort((a, b) => b.score - a.score).slice(this.maxSuggestionNum);
        container = this.createCommandsContainer();
        container.classList.add("suggestions");
        suggestions.forEach((suggestion) => {
          container.appendChild(suggestion.commandNode);
        });
        return true;
      } else {
        const anonymousCommand = this.commands.find((c) => !c.name && (!c.when || c.when()));
        if (anonymousCommand) await this.execCallback(anonymousCommand.callback);
        else this.showTip(this.defaultText.empty);
        return false;
      }
    }
    /**
    * Bind events of pressing `keydown` and `keyup` key.
    */
    initInputEvents() {
      this.promptNode.addEventListener("keydown", (event) => {
        if (["ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          let selectedIndex;
          const allItems = [...Array.from(this.getCommandsContainer().querySelectorAll(".command"))].filter((e) => e.style.display != "none");
          selectedIndex = allItems.findIndex((e) => e.classList.contains("selected"));
          if (selectedIndex != -1) {
            allItems[selectedIndex].classList.remove("selected");
            selectedIndex += event.key == "ArrowUp" ? -1 : 1;
          } else if (event.key == "ArrowUp") selectedIndex = allItems.length - 1;
          else selectedIndex = 0;
          if (selectedIndex == -1) selectedIndex = allItems.length - 1;
          else if (selectedIndex == allItems.length) selectedIndex = 0;
          allItems[selectedIndex].classList.add("selected");
          const commandsContainer = this.getCommandsContainer();
          commandsContainer.scrollTo(0, commandsContainer.querySelector(".selected").offsetTop - commandsContainer.offsetHeight + 7.5);
          allItems[selectedIndex].classList.add("selected");
        }
      });
      this.promptNode.addEventListener("keyup", async (event) => {
        if (event.key == "Enter") this.trigger();
        else if (event.key == "Escape") if (this.inputNode.value.length > 0) this.inputNode.value = "";
        else this.exit();
        else if (["ArrowUp", "ArrowDown"].includes(event.key)) return;
        const currentInputText = this.inputNode.value;
        if (currentInputText == this.lastInputText) return;
        this.lastInputText = currentInputText;
        window.setTimeout(async () => {
          await this.showSuggestions(currentInputText);
        });
      });
    }
    /**
    * Create a commandsContainer and display a text
    */
    showTip(text) {
      const tipNode = this.ui.createElement(this.document, "div", {
        classList: ["tip"],
        properties: { innerText: text }
      });
      const container = this.createCommandsContainer();
      container.classList.add("suggestions");
      container.appendChild(tipNode);
      return tipNode;
    }
    /**
    * Mark the selected item with class `selected`.
    * @param item HTMLDivElement
    */
    selectItem(item) {
      this.getCommandsContainer().querySelectorAll(".command").forEach((e) => e.classList.remove("selected"));
      item.classList.add("selected");
    }
    addStyle() {
      const style$1 = this.ui.createElement(this.document, "style", {
        namespace: "html",
        id: "prompt-style"
      });
      style$1.innerText = `
      .prompt-container * {
        box-sizing: border-box;
      }
      .prompt-container {
        ---radius---: 10px;
        position: fixed;
        left: 25%;
        top: 10%;
        width: 50%;
        border-radius: var(---radius---);
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        font-size: 18px;
        box-shadow: 0px 1.8px 7.3px rgba(0, 0, 0, 0.071),
                    0px 6.3px 24.7px rgba(0, 0, 0, 0.112),
                    0px 30px 90px rgba(0, 0, 0, 0.2);
        font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Inter", "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Microsoft YaHei Light", sans-serif;
        background-color: var(--material-background) !important;
        border: var(--material-border-quarternary) !important;
      }
      
      /* input */
      .prompt-container .input-container  {
        width: 100%;
      }

      .input-container input {
        width: -moz-available;
        height: 40px;
        padding: 24px;
        border: none;
        outline: none;
        font-size: 18px;
        margin: 0 !important;
        border-radius: var(---radius---);
        background-color: var(--material-background);
      }
      
      .input-container .cta {
        border-bottom: var(--material-border-quarternary);
        margin: 5px auto;
      }
      
      /* results */
      .commands-containers {
        width: 100%;
        height: 100%;
      }
      .commands-container {
        max-height: calc(${this.maxLineNum} * 35.5px);
        width: calc(100% - 12px);
        margin-left: 12px;
        margin-right: 0%;
        overflow-y: auto;
        overflow-x: hidden;
      }
      
      .commands-container .command {
        display: flex;
        align-content: baseline;
        justify-content: space-between;
        border-radius: 5px;
        padding: 6px 12px;
        margin-right: 12px;
        margin-top: 2px;
        margin-bottom: 2px;
      }
      .commands-container .command .content {
        display: flex;
        width: 100%;
        justify-content: space-between;
        flex-direction: row;
        overflow: hidden;
      }
      .commands-container .command .content .name {
        white-space: nowrap; 
        text-overflow: ellipsis;
        overflow: hidden;
      }
      .commands-container .command .content .aux {
        display: flex;
        align-items: center;
        align-self: center;
        flex-shrink: 0;
      }
      
      .commands-container .command .content .aux .label {
        font-size: 15px;
        color: var(--fill-primary);
        padding: 2px 6px;
        background-color: var(--color-background);
        border-radius: 5px;
      }
      
      .commands-container .selected {
          background-color: var(--material-mix-quinary);
      }

      .commands-container .highlight {
        font-weight: bold;
      }

      .tip {
        color: var(--fill-primary);
        text-align: center;
        padding: 12px 12px;
        font-size: 18px;
      }

      /* instructions */
      .instructions {
        display: flex;
        align-content: center;
        justify-content: center;
        font-size: 15px;
        height: 2.5em;
        width: 100%;
        border-top: var(--material-border-quarternary);
        color: var(--fill-secondary);
        margin-top: 5px;
      }
      
      .instructions .instruction {
        margin: auto .5em;  
      }
      
      .instructions .key {
        margin-right: .2em;
        font-weight: 600;
      }
    `;
      this.document.documentElement.appendChild(style$1);
    }
    registerShortcut() {
      this.document.addEventListener("keydown", (event) => {
        if (event.shiftKey && event.key.toLowerCase() == "p") {
          if (event.originalTarget.isContentEditable || "value" in event.originalTarget || this.commands.length == 0) return;
          event.preventDefault();
          event.stopPropagation();
          if (this.promptNode.style.display == "none") {
            this.promptNode.style.display = "flex";
            if (this.promptNode.querySelectorAll(".commands-container").length == 1) this.showCommands(this.commands, true);
            this.promptNode.focus();
            this.inputNode.focus();
          } else this.promptNode.style.display = "none";
        }
      }, true);
    }
  };
  var PromptManager = class extends ManagerTool {
    prompt;
    /**
    * Save the commands registered from this manager
    */
    commands = [];
    constructor(base) {
      super(base);
      const globalCache = toolkitGlobal_default.getInstance()?.prompt;
      if (!globalCache) throw new Error("Prompt is not initialized.");
      if (!globalCache._ready) {
        globalCache._ready = true;
        globalCache.instance = new Prompt();
      }
      this.prompt = globalCache.instance;
    }
    /**
    * Register commands. Don't forget to call `unregister` on plugin exit.
    * @param commands Command[]
    * @example
    * ```ts
    * let getReader = () => {
    *   return BasicTool.getZotero().Reader.getByTabID(
    *     (Zotero.getMainWindow().Zotero_Tabs).selectedID
    *   )
    * }
    *
    * register([
    *   {
    *     name: "Split Horizontally",
    *     label: "Zotero",
    *     when: () => getReader() as boolean,
    *     callback: (prompt: Prompt) => getReader().menuCmd("splitHorizontally")
    *   },
    *   {
    *     name: "Split Vertically",
    *     label: "Zotero",
    *     when: () => getReader() as boolean,
    *     callback: (prompt: Prompt) => getReader().menuCmd("splitVertically")
    *   }
    * ])
    * ```
    */
    register(commands) {
      commands.forEach((c) => c.id ??= c.name);
      this.prompt.commands = [...this.prompt.commands, ...commands];
      this.commands = [...this.commands, ...commands];
      this.prompt.showCommands(this.commands, true);
    }
    /**
    * You can delete a command registed before by its name.
    * @remarks
    * There is a premise here that the names of all commands registered by a single plugin are not duplicated.
    * @param id Command.name
    */
    unregister(id) {
      this.prompt.commands = this.prompt.commands.filter((c) => c.id != id);
      this.commands = this.commands.filter((c) => c.id != id);
    }
    /**
    * Call `unregisterAll` on plugin exit.
    */
    unregisterAll() {
      this.prompt.commands = this.prompt.commands.filter((c) => {
        return this.commands.every((_c) => _c.id != c.id);
      });
      this.commands = [];
    }
  };
  var ExtraFieldTool = class extends BasicTool {
    getExtraFields(item, parser = "enhanced") {
      const extraFiledRaw = item.getField("extra");
      if (parser === "classical") return this.getGlobal("Zotero").Utilities.Internal.extractExtraFields(extraFiledRaw).fields;
      else {
        const map = /* @__PURE__ */ new Map();
        const nonStandardFields = [];
        extraFiledRaw.split("\n").forEach((line) => {
          if (!line) return;
          const split = line.split(": ");
          if (split.length >= 2 && split[0]) {
            const key = split[0];
            const value = split.slice(1).join(": ");
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(value);
          } else nonStandardFields.push(line);
        });
        if (nonStandardFields.length > 0) map.set("__nonStandard__", [nonStandardFields.join("\n")]);
        return map;
      }
    }
    getExtraField(item, key, all = false) {
      const fields = this.getExtraFields(item, "enhanced");
      const values = fields.get(key);
      if (!values) return void 0;
      return all ? values : values[0];
    }
    /**
    * Replace extra field of an item.
    * @param item
    * @param fields
    * @param [options] Additional options.
    * @param [options.save] Whether to save the item, default to true.
    */
    async replaceExtraFields(item, fields, options = {}) {
      const { save = true } = options;
      const kvs = [];
      fields.forEach((values, key) => {
        key === "__nonStandard__" ? kvs.push(...fields.get("__nonStandard__")) : values.forEach((v) => kvs.push(`${key}: ${v}`));
      });
      item.setField("extra", kvs.join("\n"));
      if (save) await item.saveTx();
    }
    /**
    * Set a key-value pair in the item's extra field.
    * If the key already exists, it can be overwritten or appended.
    * @param item Zotero item
    * @param key Field key
    * @param value Field value or list of values
    * @param options Additional options
    * @param [options.append] Whether to append to existing values, default to false
    * @param [options.save] Whether to save the item, default to true
    */
    async setExtraField(item, key, value, options = {}) {
      const { append = false, save = true } = options;
      const fields = this.getExtraFields(item, "enhanced");
      if (value === "" || typeof value === "undefined") fields.delete(key);
      else {
        const values = Array.isArray(value) ? value : [value];
        if (append && fields.has(key)) fields.get(key).push(...values);
        else fields.set(key, values);
      }
      await this.replaceExtraFields(item, fields, { save });
    }
  };
  var ReaderTool = class extends BasicTool {
    /**
    * Get the selected tab reader.
    * @param waitTime Wait for n MS until the reader is ready
    */
    async getReader(waitTime = 5e3) {
      const Zotero_Tabs = this.getGlobal("Zotero_Tabs");
      if (Zotero_Tabs.selectedType !== "reader") return void 0;
      let reader = Zotero.Reader.getByTabID(Zotero_Tabs.selectedID);
      let delayCount = 0;
      const checkPeriod = 50;
      while (!reader && delayCount * checkPeriod < waitTime) {
        await new Promise((resolve) => setTimeout(resolve, checkPeriod));
        reader = Zotero.Reader.getByTabID(Zotero_Tabs.selectedID);
        delayCount++;
      }
      await reader?._initPromise;
      return reader;
    }
    /**
    * Get all window readers.
    */
    getWindowReader() {
      const Zotero_Tabs = this.getGlobal("Zotero_Tabs");
      const windowReaders = [];
      const tabs = Zotero_Tabs._tabs.map((e) => e.id);
      for (let i = 0; i < Zotero.Reader._readers.length; i++) {
        let flag = false;
        for (let j = 0; j < tabs.length; j++) if (Zotero.Reader._readers[i].tabID === tabs[j]) {
          flag = true;
          break;
        }
        if (!flag) windowReaders.push(Zotero.Reader._readers[i]);
      }
      return windowReaders;
    }
    /**
    * Get Reader tabpanel deck element.
    * @deprecated - use item pane api
    * @alpha
    */
    getReaderTabPanelDeck() {
      const deck = this.getGlobal("window").document.querySelector(".notes-pane-deck")?.previousElementSibling;
      return deck;
    }
    /**
    * Add a reader tabpanel deck selection change observer.
    * @deprecated - use item pane api
    * @alpha
    * @param callback
    */
    async addReaderTabPanelDeckObserver(callback) {
      await waitUtilAsync(() => !!this.getReaderTabPanelDeck());
      const deck = this.getReaderTabPanelDeck();
      const observer = new (this.getGlobal("MutationObserver"))(async (mutations) => {
        mutations.forEach(async (mutation) => {
          const target = mutation.target;
          if (target.classList.contains("zotero-view-tabbox") || target.tagName === "deck") callback();
        });
      });
      observer.observe(deck, {
        attributes: true,
        attributeFilter: ["selectedIndex"],
        subtree: true
      });
      return observer;
    }
    /**
    * Get the selected annotation data.
    * @param reader Target reader
    * @returns The selected annotation data.
    */
    getSelectedAnnotationData(reader) {
      const annotation = reader?._internalReader._lastView._selectionPopup?.annotation;
      return annotation;
    }
    /**
    * Get the text selection of reader.
    * @param reader Target reader
    * @returns The text selection of reader.
    */
    getSelectedText(reader) {
      return this.getSelectedAnnotationData(reader)?.text ?? "";
    }
  };
  var ZoteroToolkit = class extends BasicTool {
    static _version = BasicTool._version;
    UI = new UITool(this);
    Reader = new ReaderTool(this);
    ExtraField = new ExtraFieldTool(this);
    FieldHooks = new FieldHookManager(this);
    Keyboard = new KeyboardManager(this);
    Prompt = new PromptManager(this);
    Menu = new MenuManager(this);
    Clipboard = makeHelperTool(ClipboardHelper, this);
    FilePicker = makeHelperTool(FilePickerHelper, this);
    Patch = makeHelperTool(PatchHelper, this);
    ProgressWindow = makeHelperTool(ProgressWindowHelper, this);
    VirtualizedTable = makeHelperTool(VirtualizedTableHelper, this);
    Dialog = makeHelperTool(DialogHelper, this);
    LargePrefObject = makeHelperTool(LargePrefHelper, this);
    Guide = makeHelperTool(GuideHelper, this);
    constructor() {
      super();
    }
    /**
    * Unregister everything created by managers.
    */
    unregisterAll() {
      unregister(this);
    }
  };

  // package.json
  var config = {
    addonName: "zotero-filerenamer",
    addonID: "zotero-filerenamer@user",
    addonRef: "zoterofilerenamer",
    addonInstance: "ZoteroFileRenamer",
    prefsPrefix: "extensions.zotero.filerenamer"
  };

  // src/hooks.ts
  var hooks_exports = {};
  __export(hooks_exports, {
    onMainWindowLoad: () => onMainWindowLoad,
    onMainWindowUnload: () => onMainWindowUnload,
    onShutdown: () => onShutdown,
    onStartup: () => onStartup
  });

  // src/modules/inspireIdentifiers.ts
  function field(item, name) {
    const value = item.getField(name);
    return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
  }
  function recid(value) {
    if (!value || !/^\d+$/.test(value)) return null;
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? String(id) : null;
  }
  var INSPIRE_LINK = /^(?:(?:https?:)?\/\/)?(?:www\.)?inspirehep\.net\//i;
  var RECORD_PATH = /^\/?(?:api\/)?(?:literature|record)\/(\d+)(?=[/?#]|$)/i;
  var INSPIRE_ID = /^\s*inspire(?:[ -]?hep)?\s*(?:recid|id)\s*:\s*(\d+)\s*$/i;
  function extractRecidFromRef(ref) {
    if (typeof ref !== "string") return null;
    const path = ref.trim().replace(INSPIRE_LINK, "");
    return recid(path.match(RECORD_PATH)?.[1]);
  }
  function deriveRecidFromItem(item) {
    const archive = field(item, "archive");
    const location = recid(field(item, "archiveLocation"));
    if (location && /^inspire(?:[ -]?hep)?$/i.test(archive)) return location;
    const url = field(item, "url");
    const fromURL = INSPIRE_LINK.test(url) && extractRecidFromRef(url);
    if (fromURL) return fromURL;
    for (const line of field(item, "extra").split(/\r?\n/)) {
      if (/^FileRenamer(?:Base|Basic|Derived)?:/.test(line)) continue;
      const id = recid(line.match(INSPIRE_ID)?.[1]);
      if (id) return id;
      const text = line.replace(/^\s*(?:inspire(?:[ -]?hep)?|url):/i, "");
      for (const token of text.split(/[\s<>()"]+/)) {
        if (!INSPIRE_LINK.test(token)) continue;
        const linked = extractRecidFromRef(token.replace(/[.,;]$/, ""));
        if (linked) return linked;
      }
    }
    return archive ? null : location;
  }
  function parseDOI(value = "") {
    const bare = value.replace(/^doi:\s*/i, "");
    const link = bare.match(/^https?:\/\/(?:dx\.)?doi\.org\/([^?#]+)/i);
    try {
      const doi = link ? decodeURIComponent(link[1]) : bare;
      if (/^10\.\d{4,9}\/\S+$/.test(doi)) return doi.toLowerCase();
    } catch {
    }
  }
  function parseArxiv(value = "") {
    const id = value.toLowerCase().replace(/^https?:\/\/(?:(?:www|export)\.)?arxiv\.org\/(?:abs|pdf|html)\//, "").replace(/^(?:arxiv:\s*|10\.48550\/arxiv\.)/, "").replace(/[?#].*$/, "").replace(/(?:v[1-9]\d*)?(?:\.pdf|\/|\s*\[[^\]]+\])?$/, "");
    if (/^\d{2}(?:0[1-9]|1[0-2])\.\d{4,5}$/.test(id)) return id;
    const legacy = id.match(/^([a-z-]+)(?:\.[a-z-]+)?\/(\d{2}(?:0[1-9]|1[0-2])\d{3})$/);
    if (legacy) return legacy[1] + "/" + legacy[2];
  }
  function externalIdentifiers(item) {
    const extra = field(item, "extra");
    const url = field(item, "url");
    const doi = parseDOI(field(item, "DOI")) ?? parseDOI(extra.match(/^[ \t]*doi:[ \t]*(\S+)/im)?.[1]) ?? parseDOI(url);
    const repository = field(item, "repository");
    const archiveID = field(item, "archiveID");
    const isArxiv = !repository || /^arxiv$/i.test(repository) || /^arxiv:/i.test(archiveID);
    const arxiv = parseArxiv(isArxiv ? archiveID : "") ?? parseArxiv(extra.match(/^[ \t]*(?:arxiv|_?eprint):[ \t]*([^\s\[]+)/im)?.[1]) ?? parseArxiv(url) ?? parseArxiv(doi) ?? parseArxiv(field(item, "journalAbbreviation").match(/^arxiv:.+/i)?.[0]) ?? parseArxiv(/^arxiv$/i.test(field(item, "archive")) ? field(item, "archiveLocation") : "");
    return { doi, arxiv };
  }

  // src/modules/settings.ts
  var PREF_PREFIX = "extensions.zotero.filerenamer.";
  var GLOBAL_PREF = true;
  function getPref(name) {
    return Zotero.Prefs.get(PREF_PREFIX + name, GLOBAL_PREF);
  }
  function setPref(name, value) {
    Zotero.Prefs.set(PREF_PREFIX + name, value, GLOBAL_PREF);
  }
  var Settings = {
    get minimumUpdateIntervalHours() {
      try {
        const val = getPref("minimumUpdateIntervalHours");
        return typeof val === "number" && Number.isInteger(val) && val >= 0 ? val : 24;
      } catch {
        return 24;
      }
    },
    get offlineMode() {
      try {
        const val = getPref("offlineMode");
        return typeof val === "boolean" ? val : false;
      } catch {
        return false;
      }
    },
    set offlineMode(v) {
      setPref("offlineMode", v);
    },
    get maxLabelsShown() {
      try {
        const val = getPref("maxLabelsShown");
        return typeof val === "number" ? val : 5;
      } catch {
        return 5;
      }
    },
    set maxLabelsShown(v) {
      setPref("maxLabelsShown", v);
    },
    get basicTitleColor() {
      try {
        const val = getPref("labelColor");
        return typeof val === "string" ? val : "#dc2626";
      } catch {
        return "#dc2626";
      }
    },
    set basicTitleColor(v) {
      setPref("labelColor", v);
    },
    get highlightBasicTitles() {
      try {
        const val = getPref("highlightBasicTitles");
        return typeof val === "boolean" ? val : false;
      } catch {
        return false;
      }
    },
    set highlightBasicTitles(v) {
      setPref("highlightBasicTitles", v);
    },
    get derivedTitleColor() {
      try {
        const val = getPref("derivedTitleColor");
        return typeof val === "string" ? val : "#2563eb";
      } catch {
        return "#2563eb";
      }
    },
    set derivedTitleColor(v) {
      setPref("derivedTitleColor", v);
    },
    get highlightDerivedTitles() {
      try {
        const val = getPref("highlightDerivedTitles");
        return typeof val === "boolean" ? val : false;
      } catch {
        return false;
      }
    },
    set highlightDerivedTitles(v) {
      setPref("highlightDerivedTitles", v);
    },
    get labelColor() {
      return this.basicTitleColor;
    },
    set labelColor(v) {
      this.basicTitleColor = v;
    },
    get basicLabelPrefix() {
      try {
        const val = getPref("basicLabelPrefix");
        return typeof val === "string" ? val.trim() : "A";
      } catch {
        return "A";
      }
    },
    set basicLabelPrefix(v) {
      setPref("basicLabelPrefix", v.trim());
    }
  };

  // src/modules/inspireClient.ts
  var MissingRootError = class extends Error {
  };
  var LITERATURE = "https://inspirehep.net/api/literature";
  var PAGE_SIZE = 1e3;
  var RESULT_WINDOW = 1e4;
  var requests = [];
  var blockedUntil = 0;
  async function waitForSlot() {
    while (true) {
      const now = Date.now();
      while (requests.length && requests[0] <= now - 5100) requests.shift();
      const waitUntil2 = Math.max(blockedUntil, requests.length >= 15 ? requests[0] + 5100 : 0);
      if (waitUntil2 <= now) {
        requests.push(now);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, waitUntil2 - now));
    }
  }
  function recordID(hit) {
    const id = String(hit.metadata?.control_number ?? hit.id);
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new Error("Missing or invalid INSPIRE record number");
    }
    return id;
  }
  async function search(query, fields, size, page = 1) {
    const url = `${LITERATURE}?q=${encodeURIComponent(query)}&fields=${fields}&sort=mostrecent&size=${size}&page=${page}`;
    for (let attempt = 0; ; attempt++) {
      await waitForSlot();
      if (typeof addon !== "undefined" && !addon.data.alive) throw new Error("Plugin stopped");
      if (Settings.offlineMode) throw new Error("Offline mode");
      const response = await Zotero.HTTP.request("GET", url, {
        noCache: true,
        timeout: 3e4,
        successCodes: false,
        errorDelayMax: 0
      });
      if (response.status === 429) {
        blockedUntil = Date.now() + 5100;
        if (!attempt) continue;
      }
      if (response.status !== 200) throw new Error(`INSPIRE HTTP ${response.status}`);
      const result = JSON.parse(response.responseText)?.hits;
      const total = result?.total?.value ?? result?.total;
      if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(result?.hits) || result.total?.relation === "gte" || result.hits.length > total) {
        throw new Error("Invalid or incomplete INSPIRE search result");
      }
      return { total, hits: result.hits };
    }
  }
  async function lookupIdentifier(kind, value) {
    const query = kind === "doi" ? `doi:${JSON.stringify(value)}` : `arxiv:${value}`;
    const field2 = kind === "doi" ? "dois" : "arxiv_eprints";
    const { hits, total } = await search(query, `control_number,${field2}`, 2);
    if (total === 0) return null;
    if (total !== 1 || !hits[0]?.metadata?.[field2]?.some((entry) => entry.value.toLowerCase() === value)) {
      throw new Error(`Ambiguous or mismatched ${kind} result`);
    }
    return recordID(hits[0]);
  }
  async function fetchReferences(recid2) {
    const { total, hits } = await search(`recid:${recid2}`, "control_number,references", 1);
    const hit = hits[0];
    if (total !== 1 || !hit?.metadata || recordID(hit) !== recid2) {
      throw new MissingRootError("INSPIRE record missing or mismatched");
    }
    const { references = [] } = hit.metadata;
    if (!Array.isArray(references)) throw new Error("Invalid INSPIRE bibliography");
    const positions = /* @__PURE__ */ new Map();
    references.forEach((reference, index) => {
      const id = extractRecidFromRef(reference.record?.$ref) ?? reference.reference?.urls?.map((url) => extractRecidFromRef(url.value)).find(Boolean);
      if (id && !positions.has(id)) positions.set(id, index + 1);
    });
    return positions;
  }
  async function fetchCitations(recid2) {
    const dates = /* @__PURE__ */ new Map();
    async function readRange(low, high) {
      const range = high !== void 0 ? ` AND recid:${low}->${high}` : low > 1 ? ` AND recid:>${low - 1}` : "";
      const query = `refersto:recid:${recid2}${range}`;
      const readPage = (page) => search(query, "control_number,earliest_date", PAGE_SIZE, page);
      const first = await readPage(1);
      const before = dates.size;
      if (first.total > RESULT_WINDOW) {
        const pivot = high === void 0 ? Math.max(1e6, low * 2) : Math.floor((low + high) / 2);
        if (low === high || !Number.isSafeInteger(pivot)) throw new Error("Invalid citation range");
        await readRange(low, pivot);
        await readRange(pivot + 1, high);
      } else {
        for (let page = 1; ; page++) {
          const result = page === 1 ? first : await readPage(page);
          if (result.total !== first.total || !result.hits.length && result.total > 0) {
            throw new Error("INSPIRE citation list changed during pagination");
          }
          for (const hit of result.hits) {
            const id = recordID(hit);
            if (dates.has(id) || Number(id) < low || high !== void 0 && Number(id) > high) {
              throw new Error("Overlapping INSPIRE citation pages");
            }
            const date = hit.metadata?.earliest_date;
            dates.set(id, date && /^\d{4}(-\d{2}){0,2}$/.test(date) ? date : "unknown");
          }
          if (dates.size - before >= first.total) break;
        }
      }
      if (dates.size - before !== first.total) throw new Error("Incomplete INSPIRE citation list");
    }
    await readRange(1);
    const sorted = [...dates].sort(([idA, a], [idB, b]) => a === b ? Number(idA) - Number(idB) : a < b ? -1 : 1);
    return new Map(sorted.map(([id], index) => [id, index + 1]));
  }

  // src/modules/relationDatabase.ts
  var sides = ["references", "citations"];
  var schema = [
    // A successful empty list needs its own timestamp, even with no edges.
    `CREATE TABLE relation_lists (
    root_recid INTEGER NOT NULL CHECK (root_recid > 0),
    kind TEXT NOT NULL CHECK (kind IN ('references', 'citations')),
    refreshed_at INTEGER NOT NULL CHECK (refreshed_at >= 0),
    PRIMARY KEY (root_recid, kind)
  )`,
    `CREATE TABLE relations (
    root_recid INTEGER NOT NULL,
    kind TEXT NOT NULL,
    related_recid INTEGER NOT NULL CHECK (related_recid > 0),
    position INTEGER NOT NULL CHECK (position > 0),
    PRIMARY KEY (root_recid, kind, related_recid),
    FOREIGN KEY (root_recid, kind) REFERENCES relation_lists ON DELETE CASCADE
  )`,
    `CREATE TABLE identifiers (
    kind TEXT NOT NULL CHECK (kind IN ('arxiv', 'doi')),
    identifier TEXT NOT NULL,
    recid INTEGER CHECK (recid > 0),
    refreshed_at INTEGER NOT NULL CHECK (refreshed_at >= 0),
    PRIMARY KEY (kind, identifier)
  )`
  ];
  var RelationDatabase = class {
    constructor(db) {
      this.db = db;
    }
    async list(recid2, side) {
      const rows = await this.db.execute(
        `SELECT refreshed_at, related_recid, position FROM relation_lists
       LEFT JOIN relations USING (root_recid, kind)
       WHERE root_recid = ? AND kind = ?`,
        [Number(recid2), side]
      );
      if (!rows.length) return void 0;
      const positions = /* @__PURE__ */ new Map();
      for (const row of rows) {
        const id = row.getResultByName("related_recid");
        if (id === null) continue;
        const position = Number(row.getResultByName("position"));
        if (!validID(id) || !Number.isSafeInteger(position) || position < 1) {
          throw new Error(`Invalid ${side} entry for INSPIRE ${recid2}`);
        }
        positions.set(String(id), position);
      }
      return { timestamp: Number(rows[0].getResultByName("refreshed_at")), positions };
    }
    async replaceList(recid2, side, positions) {
      await this.db.executeTransaction(() => this.writeList(recid2, side, positions, Date.now()), "IMMEDIATE");
    }
    async writeList(recid2, side, positions, timestamp) {
      const root = Number(recid2);
      await this.db.execute("DELETE FROM relations WHERE root_recid = ? AND kind = ?", [root, side]);
      await this.db.execute(
        `INSERT INTO relation_lists (root_recid, kind, refreshed_at) VALUES (?, ?, ?)
       ON CONFLICT(root_recid, kind) DO UPDATE SET refreshed_at = excluded.refreshed_at`,
        [root, side, timestamp]
      );
      const entries = [...positions];
      for (let start = 0; start < entries.length; start += 200) {
        const batch = entries.slice(start, start + 200);
        await this.db.execute(
          `INSERT INTO relations (root_recid, kind, related_recid, position)
         VALUES ${batch.map(() => "(?, ?, ?, ?)").join(", ")}`,
          batch.flatMap(([id, position]) => [root, side, Number(id), position])
        );
      }
    }
    async identifier(kind, value) {
      const [row] = await this.db.execute(
        "SELECT recid, refreshed_at FROM identifiers WHERE kind = ? AND identifier = ?",
        [kind, value]
      );
      if (!row) return void 0;
      const id = row.getResultByName("recid");
      if (id !== null && !validID(id)) throw new Error(`Invalid INSPIRE ID for ${value}`);
      return { recid: id === null ? null : String(id), timestamp: Number(row.getResultByName("refreshed_at")) };
    }
    async saveIdentifier(kind, value, recid2, timestamp = Date.now()) {
      await this.db.execute(
        `INSERT INTO identifiers (kind, identifier, recid, refreshed_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(kind, identifier) DO UPDATE SET recid = excluded.recid, refreshed_at = excluded.refreshed_at`,
        [kind, value, recid2 === null ? null : Number(recid2), timestamp]
      );
    }
    async initialize(directory, warnings) {
      await this.db.execute("PRAGMA foreign_keys = ON");
      const [row] = await this.db.execute("PRAGMA user_version");
      const version2 = Number(row.getResultByName("user_version"));
      if (version2 === 1) return;
      if (version2 !== 0) throw new Error(`Unsupported FileRenamer database version ${version2}`);
      const paths = await IOUtils.getChildren(directory);
      await this.db.executeTransaction(async () => {
        for (const sql of schema) await this.db.execute(sql);
        for (const path of paths) {
          const name = PathUtils.filename(path);
          const root = /^([1-9]\d*)\.json$/.exec(name)?.[1];
          if (!root && name !== "identifiers.json") continue;
          let data;
          try {
            data = await IOUtils.readJSON(path);
          } catch (err) {
            warnings.push(`Could not import ${name}.`);
            Zotero.logError(`[FileRenamer] Cannot import ${name}: ${err}`);
            continue;
          }
          if (root) {
            for (const side of sides) {
              const entry = data?.[side];
              const positions = parsePositions(entry?.positions);
              if (positions && validTime(entry?.timestamp)) {
                await this.writeList(root, side, positions, entry.timestamp);
              }
            }
          } else {
            for (const [key, entry] of Object.entries(data ?? {})) {
              const [kind, ...parts] = key.split(":");
              if ((kind === "doi" || kind === "arxiv") && parts.length && validID(entry?.recid) && validTime(entry?.timestamp)) {
                await this.saveIdentifier(kind, parts.join(":"), entry.recid, entry.timestamp);
              }
            }
          }
        }
        await this.importLegacyPreferences();
        await this.db.execute("PRAGMA user_version = 1");
      }, "IMMEDIATE");
    }
    async importLegacyPreferences() {
      for (const name of ["inspireCache", "localRelationCache"]) {
        let data;
        try {
          const raw = Zotero.Prefs.get(`extensions.zotero.filerenamer.${name}`, true);
          if (!raw || typeof raw !== "string") continue;
          data = JSON.parse(raw);
        } catch (err) {
          Zotero.logError(`[FileRenamer] Cannot import ${name}: ${err}`);
          continue;
        }
        for (const [id, entry] of Object.entries(data ?? {})) {
          if (!validID(id) || name === "localRelationCache" && !entry?.hasFetchedRelations) continue;
          for (const side of sides) {
            const positions = parsePositions(entry?.[side]);
            if (!positions?.size) continue;
            const exists = await this.db.execute(
              "SELECT 1 FROM relation_lists WHERE root_recid = ? AND kind = ?",
              [Number(id), side]
            );
            if (!exists.length) await this.writeList(id, side, positions, 0);
          }
        }
      }
    }
  };
  function validID(id) {
    return /^[1-9]\d*$/.test(String(id)) && Number.isSafeInteger(Number(id));
  }
  function validTime(value) {
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
  }
  function parsePositions(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return;
    const positions = /* @__PURE__ */ new Map();
    for (const [id, n] of Object.entries(data)) {
      if (!validID(id) || !Number.isSafeInteger(n) || n < 1) return;
      positions.set(id, n);
    }
    return positions;
  }
  async function withRelationDatabase(warnings, work) {
    const directory = PathUtils.join(Zotero.DataDirectory.dir, "zoterofilerenamer");
    await IOUtils.makeDirectory(directory, { ignoreExisting: true });
    const sqlite = Zotero.DB.Sqlite;
    const db = await sqlite.openConnection({
      path: PathUtils.join(directory, "relations.sqlite"),
      openNotExclusive: true,
      sharedMemoryCache: false
    });
    try {
      const store = new RelationDatabase(db);
      await store.initialize(directory, warnings);
      return await work(store);
    } finally {
      await db.close();
    }
  }

  // src/modules/inspireApi.ts
  function isRecent(timestamp) {
    const age = Date.now() - timestamp;
    return timestamp > 0 && age >= 0 && age < Settings.minimumUpdateIntervalHours * 36e5;
  }
  async function fetchBaseItemData(store, recid2, warnings) {
    const result = {
      references: /* @__PURE__ */ new Map(),
      citations: /* @__PURE__ */ new Map(),
      confirmed: { references: false, citations: false },
      refreshed: false
    };
    let missingRoot = false;
    for (const side of sides) {
      const cached = await store.list(recid2, side);
      if (cached) result[side] = cached.positions;
      if (missingRoot) continue;
      if (Settings.offlineMode || cached && isRecent(cached.timestamp)) {
        result.confirmed[side] = !!cached && cached.timestamp > 0;
        if (!cached) warnings.push(`No offline ${side} for INSPIRE ${recid2}.`);
        continue;
      }
      let positions;
      try {
        positions = await (side === "references" ? fetchReferences(recid2) : fetchCitations(recid2));
      } catch (err) {
        if (err instanceof MissingRootError) missingRoot = true;
        Zotero.logError(`[FileRenamer] Failed to refresh ${side} for ${recid2}: ${err}`);
        warnings.push(`Could not refresh ${side} for INSPIRE ${recid2}. Keeping previous data.`);
        continue;
      }
      await store.replaceList(recid2, side, positions);
      result[side] = positions;
      result.confirmed[side] = true;
      result.refreshed = true;
    }
    return result;
  }
  async function resolveItemRecids(store, items, warnings) {
    const recids = /* @__PURE__ */ new Map();
    const checked = /* @__PURE__ */ new Map();
    for (const item of items) {
      if (typeof addon !== "undefined" && !addon.data.alive) break;
      const direct = deriveRecidFromItem(item);
      if (direct) {
        recids.set(item, direct);
        continue;
      }
      const identifiers = externalIdentifiers(item);
      for (const kind of ["arxiv", "doi"]) {
        const value = identifiers[kind];
        if (!value) continue;
        const key = `${kind}:${value}`;
        if (!checked.has(key)) {
          const cached = await store.identifier(kind, value);
          let id2 = cached?.recid ?? null;
          if (!Settings.offlineMode && (!cached || !isRecent(cached.timestamp))) {
            let match;
            try {
              match = await lookupIdentifier(kind, value);
            } catch (err) {
              Zotero.logError(`[FileRenamer] INSPIRE ${kind} lookup failed: ${err}`);
              warnings.push(`Failed to verify ${key} with INSPIRE.`);
            }
            if (match !== void 0) {
              await store.saveIdentifier(kind, value, match);
              id2 = match;
            }
          }
          checked.set(key, id2);
        }
        const id = checked.get(key);
        if (id) {
          recids.set(item, id);
          break;
        }
      }
    }
    return recids;
  }

  // src/modules/notifications.ts
  var ICONS = {
    success: "chrome://zotero/skin/tick.png",
    info: "chrome://zotero/skin/tick.png",
    warning: "chrome://zotero/skin/warning.png",
    error: "chrome://zotero/skin/cross.png"
  };
  function showCornerNotification(headline, lines, kind = "info", closeTime = 5e3) {
    const messages = Array.isArray(lines) ? lines.filter(Boolean) : [lines].filter(Boolean);
    if (messages.length === 0) {
      return;
    }
    const progressWindow = new Zotero.ProgressWindow({ closeOnClick: true });
    progressWindow.changeHeadline(headline);
    const icon = ICONS[kind] ?? ICONS.info;
    for (const message of messages.slice(0, 8)) {
      progressWindow.addLines(message, icon);
    }
    progressWindow.show();
    progressWindow.startCloseTimer(closeTime);
  }

  // src/modules/labeler.ts
  var ADDON_NAME = "FileRenamer";
  var ANY_PREFIX_REGEX = /^(?:\[[^\]\s]+\]\s*)+/;
  var LEGACY_LABEL_PREFIX = "FileRenamer:";
  var BASIC_LABEL_PREFIX = "FileRenamerBasic:";
  var DERIVED_LABEL_PREFIX = "FileRenamerDerived:";
  var BASE_TITLE_LINE_PREFIX = "FileRenamerBase:";
  var INTERNAL_UPDATE_TTL_MS = 1500;
  var internalUpdateCounts = /* @__PURE__ */ new Map();
  var LEGAL_BASIC_LABEL_REGEX = /^(?:[A-Za-z]+)?\d+$/;
  var LEGAL_DERIVED_LABEL_REGEX = /^(?:[A-Za-z]+)?\d+-(?:\d+|C\d+)$/;
  function getLabelUpdateMode(title, extra) {
    if (extractLabelsFromExtra(extra)) return "managed";
    if (extractBaseTitleFromExtra(extra) !== null && normalizeLabels(extractLabelsFromTitle(title)).length > 0) {
      return "managed";
    }
    if (extractManualBasicLabelsFromTitle(title).length === 1) {
      return "manual-basic";
    }
    if (hasAnyLeadingBracketPrefix(title)) {
      return "invalid-prefix";
    }
    return "unlabeled";
  }
  function decrementInternalUpdateCount(itemID) {
    const count = internalUpdateCounts.get(itemID) ?? 0;
    if (count <= 1) {
      internalUpdateCounts.delete(itemID);
      return;
    }
    internalUpdateCounts.set(itemID, count - 1);
  }
  function trackInternalItemSave(itemID) {
    internalUpdateCounts.set(itemID, (internalUpdateCounts.get(itemID) ?? 0) + 1);
    setTimeout(() => {
      decrementInternalUpdateCount(itemID);
    }, INTERNAL_UPDATE_TTL_MS);
  }
  function getItemID(item) {
    const itemID = item.id;
    return typeof itemID === "number" ? itemID : void 0;
  }
  async function saveItemWithInternalGuard(item) {
    const itemID = getItemID(item);
    if (itemID === void 0) {
      await item.saveTx();
      return;
    }
    trackInternalItemSave(itemID);
    try {
      await item.saveTx();
    } catch (err) {
      decrementInternalUpdateCount(itemID);
      throw err;
    }
  }
  function consumeInternalLabelUpdate(itemID) {
    const count = internalUpdateCounts.get(itemID) ?? 0;
    if (count === 0) {
      return false;
    }
    decrementInternalUpdateCount(itemID);
    return true;
  }
  function compareTokens(t1, t2) {
    const isNum1 = /^\d+$/.test(t1);
    const isNum2 = /^\d+$/.test(t2);
    const getRank = (c) => /^\d+$/.test(c) ? 1 : /^[a-zA-Z]$/.test(c) ? 2 : c === "-" ? 3 : 4;
    const rank1 = getRank(t1);
    const rank2 = getRank(t2);
    if (rank1 !== rank2) return rank1 - rank2;
    if (isNum1 && isNum2) return parseInt(t1, 10) - parseInt(t2, 10);
    return t1.localeCompare(t2);
  }
  function compareAlphaNumericLabel(a, b) {
    const tokensA = a.match(/\d+|[^0-9]/g) || [];
    const tokensB = b.match(/\d+|[^0-9]/g) || [];
    const len = Math.min(tokensA.length, tokensB.length);
    for (let i = 0; i < len; i++) {
      const cmp = compareTokens(tokensA[i], tokensB[i]);
      if (cmp !== 0) return cmp;
    }
    return tokensA.length - tokensB.length;
  }
  function parseDerivedSegment(segment) {
    if (/^C\d+$/.test(segment)) {
      return {
        isCitation: true,
        index: parseInt(segment.slice(1), 10),
        raw: segment
      };
    }
    if (/^\d+$/.test(segment)) {
      return {
        isCitation: false,
        index: parseInt(segment, 10),
        raw: segment
      };
    }
    return {
      isCitation: segment.startsWith("C"),
      index: null,
      raw: segment
    };
  }
  function compareDerivedLabels(a, b) {
    const partsA = a.split("-");
    const partsB = b.split("-");
    const baseCmp = compareAlphaNumericLabel(partsA[0], partsB[0]);
    if (baseCmp !== 0) return baseCmp;
    const depthCmp = partsA.length - 1 - (partsB.length - 1);
    if (depthCmp !== 0) return depthCmp;
    const len = Math.min(partsA.length, partsB.length);
    for (let i = 1; i < len; i++) {
      const segA = parseDerivedSegment(partsA[i]);
      const segB = parseDerivedSegment(partsB[i]);
      if (segA.isCitation !== segB.isCitation) {
        return segA.isCitation ? 1 : -1;
      }
      if (segA.index !== null && segB.index !== null && segA.index !== segB.index) {
        return segA.index - segB.index;
      }
      const rawCmp = compareAlphaNumericLabel(segA.raw, segB.raw);
      if (rawCmp !== 0) return rawCmp;
    }
    return partsA.length - partsB.length;
  }
  function sortLabels(labels) {
    return labels.sort(compareDerivedLabels);
  }
  function isDisplayLabel(label) {
    return isTruncationLabel(label) || LEGAL_BASIC_LABEL_REGEX.test(label) || LEGAL_DERIVED_LABEL_REGEX.test(label);
  }
  function parseTitlePrefix(title) {
    const labels = [];
    let cursor = 0;
    let consumedAny = false;
    while (cursor < title.length) {
      if (consumedAny) {
        while (cursor < title.length && /\s/.test(title[cursor])) {
          cursor++;
        }
      }
      if (title[cursor] !== "[") {
        break;
      }
      const closeBracket = title.indexOf("]", cursor + 1);
      if (closeBracket === -1) {
        break;
      }
      const rawLabel = title.slice(cursor + 1, closeBracket).trim();
      if (!isDisplayLabel(rawLabel)) {
        break;
      }
      labels.push(rawLabel);
      cursor = closeBracket + 1;
      consumedAny = true;
    }
    return {
      labels,
      restStart: consumedAny ? cursor : 0
    };
  }
  function extractManualBasicLabelsFromTitle(title) {
    const { labels } = parseTitlePrefix(title);
    return labels.length === 1 && isBaseLabel(labels[0]) ? labels : [];
  }
  function extractLabelsFromTitle(title) {
    return parseTitlePrefix(title).labels;
  }
  function stripLabel(title) {
    const { labels, restStart } = parseTitlePrefix(title);
    if (labels.length === 0) {
      return title.trim();
    }
    return title.slice(restStart).trim();
  }
  function hasAnyLeadingBracketPrefix(title) {
    return ANY_PREFIX_REGEX.test(title);
  }
  function isTruncationLabel(label) {
    return /^\+\d+$/.test(label);
  }
  function isSupportedLabelDepth(label) {
    return label.split("-").length <= 2;
  }
  function isBaseLabel(label) {
    return LEGAL_BASIC_LABEL_REGEX.test(label);
  }
  function isDerivedLabel(label) {
    return LEGAL_DERIVED_LABEL_REGEX.test(label);
  }
  function splitLabels(labels) {
    const normalized = normalizeLabels(labels);
    return { basic: normalized.filter(isBaseLabel), derived: normalized.filter(isDerivedLabel) };
  }
  function extractLabelsFromExtra(extra) {
    const basic = extra.match(/^FileRenamerBasic:(.*)$/m);
    const derived = extra.match(/^FileRenamerDerived:(.*)$/m);
    if (basic || derived) {
      return {
        basic: splitLabels((basic?.[1] ?? "").split(",")).basic,
        derived: splitLabels((derived?.[1] ?? "").split(",")).derived
      };
    }
    const legacy = extra.match(/^FileRenamer:(.*)$/m);
    return legacy ? splitLabels(legacy[1].split(",")) : void 0;
  }
  function extractBaseTitleFromExtra(extra) {
    const match = extra.match(/^FileRenamerBase:(.*)$/m);
    if (!match) {
      return null;
    }
    return match[1].trimStart();
  }
  function splitManagedExtra(extra) {
    const otherLines = [];
    let baseTitle = null;
    for (const line of extra.split(/\r?\n/)) {
      if (line.startsWith(LEGACY_LABEL_PREFIX) || line.startsWith(BASIC_LABEL_PREFIX) || line.startsWith(DERIVED_LABEL_PREFIX)) {
        continue;
      }
      if (line.startsWith(BASE_TITLE_LINE_PREFIX)) {
        baseTitle = line.slice(BASE_TITLE_LINE_PREFIX.length).trimStart();
        continue;
      }
      otherLines.push(line);
    }
    while (otherLines.length && !otherLines[otherLines.length - 1].trim()) otherLines.pop();
    return { otherLines, baseTitle };
  }
  function buildManagedExtra(otherLines, labels, baseTitle) {
    const lines = [...otherLines];
    const { basic, derived } = splitLabels(labels);
    if (basic.length) lines.push(`${BASIC_LABEL_PREFIX} ${basic.join(", ")}`);
    if (derived.length) lines.push(`${DERIVED_LABEL_PREFIX} ${derived.join(", ")}`);
    if (baseTitle !== null) {
      lines.push(baseTitle ? `${BASE_TITLE_LINE_PREFIX} ${baseTitle}` : BASE_TITLE_LINE_PREFIX);
    }
    return lines.join("\n").trim();
  }
  function normalizeLabels(labels) {
    const cleaned = [];
    const seen = /* @__PURE__ */ new Set();
    for (const rawLabel of labels) {
      const label = rawLabel.trim();
      if (!label || isTruncationLabel(label) || !isSupportedLabelDepth(label)) {
        continue;
      }
      if (seen.has(label)) continue;
      seen.add(label);
      cleaned.push(label);
    }
    const bases = cleaned.filter(isBaseLabel);
    const derived = cleaned.filter(isDerivedLabel);
    return [...bases, ...sortLabels(derived)];
  }
  function formatLabelsForDisplay(labels) {
    const finalLabels = normalizeLabels(labels);
    const maxShown = Settings.maxLabelsShown;
    if (finalLabels.length <= maxShown) {
      return finalLabels;
    }
    return [
      ...finalLabels.slice(0, maxShown),
      `+${finalLabels.length - maxShown}`
    ];
  }
  function buildLabelPrefix(labels) {
    const visibleLabels = formatLabelsForDisplay(labels);
    if (visibleLabels.length === 0) return "";
    return visibleLabels.map((label) => `[${label}]`).join("") + " ";
  }
  function generateBasicLabel(index, prefix) {
    const p = prefix ?? Settings.basicLabelPrefix;
    return `${p}${index + 1}`;
  }
  function getBasicIndexForPrefix(label, prefix) {
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = label.match(new RegExp(`^${escapedPrefix}(\\d+)$`));
    if (!match) return null;
    return parseInt(match[1], 10);
  }
  function hasBasicLabel(labels) {
    return normalizeLabels(labels).some(isBaseLabel);
  }
  function hasDerivedLabel(labels) {
    return normalizeLabels(labels).some(isDerivedLabel);
  }
  function getItemsInCurrentView() {
    try {
      const items = ZoteroPane.getSortedItems();
      if (Array.isArray(items) && items.length > 0) {
        return items.filter((item) => item?.isRegularItem?.());
      }
    } catch (err) {
      Zotero.logError(`[FileRenamer] getItemsInCurrentView scan error: ${err}`);
    }
    return [];
  }
  function getSelectedCollections() {
    if (typeof ZoteroPane.getSelectedCollections === "function") {
      return ZoteroPane.getSelectedCollections() ?? [];
    }
    const collection = ZoteroPane.getSelectedCollection();
    return collection ? [collection] : [];
  }
  function getSelectedLibraryIDs() {
    if (typeof ZoteroPane.getSelectedLibraryIDs === "function") {
      return ZoteroPane.getSelectedLibraryIDs() ?? [];
    }
    const libraryID = ZoteroPane.getSelectedLibraryID();
    return typeof libraryID === "number" ? [libraryID] : [];
  }
  async function getCurrentScopeItems() {
    const itemsInView = getItemsInCurrentView();
    if (itemsInView.length > 0) {
      Zotero.debug(`[FileRenamer] getCurrentScopeItems: using ${itemsInView.length} item(s) from current view`);
      return itemsInView;
    }
    const itemsToScan = [];
    const seenItemIDs = /* @__PURE__ */ new Set();
    const addItems = (items) => {
      for (const item of items) {
        const itemID = item ? getItemID(item) : void 0;
        if (itemID !== void 0) {
          if (seenItemIDs.has(itemID)) continue;
          seenItemIDs.add(itemID);
        }
        itemsToScan.push(item);
      }
    };
    try {
      const collections = getSelectedCollections();
      Zotero.debug(`[FileRenamer] getCurrentScopeItems: ${collections.length} selected collection(s)`);
      if (collections.length > 0) {
        for (const collection of collections) {
          const children = collection.getChildItems(false);
          if (!Array.isArray(children) || children.length === 0) continue;
          addItems(
            typeof children[0] === "number" ? Zotero.Items.get(children) : children
          );
        }
      } else {
        const libraryIDs = getSelectedLibraryIDs();
        Zotero.debug(`[FileRenamer] getCurrentScopeItems: no collection, using libraryIDs = ${libraryIDs.join(", ")}`);
        for (const libraryID of libraryIDs) {
          addItems(await Zotero.Items.getAll(libraryID));
        }
      }
    } catch (err) {
      Zotero.logError(`[FileRenamer] getCurrentScopeItems scan error: ${err}`);
    }
    return itemsToScan.filter((item) => item?.isRegularItem?.());
  }
  function itemLabels(item) {
    const extra = String(item.getField("extra") || "");
    const stored = extractLabelsFromExtra(extra);
    if (stored) return stored;
    const title = String(item.getField("title") || "");
    return { basic: extractManualBasicLabelsFromTitle(title), derived: [] };
  }
  function getLabelsFromItem(item) {
    const { basic, derived } = itemLabels(item);
    return [...basic, ...derived];
  }
  function shouldUpdateItemLabels(item) {
    if (!item?.isRegularItem()) {
      return false;
    }
    const title = item.getField("title") || "";
    const extra = item.getField("extra") || "";
    const mode = getLabelUpdateMode(title, extra);
    return mode === "managed" || mode === "manual-basic";
  }
  function filterItemsEligibleForLabelUpdate(items) {
    return items.filter((item) => shouldUpdateItemLabels(item));
  }
  function setLabelsOnItem(item, labels) {
    const title = item.getField("title") || "";
    const extra = item.getField("extra") || "";
    const managedExtra = splitManagedExtra(extra);
    const baseTitle = stripLabel(title) || managedExtra.baseTitle || "";
    const finalLabels = normalizeLabels(labels);
    item.setField(
      "title",
      finalLabels.length > 0 ? `${buildLabelPrefix(finalLabels)}${baseTitle}`.trim() : baseTitle
    );
    item.setField(
      "extra",
      buildManagedExtra(managedExtra.otherLines, finalLabels, baseTitle)
    );
  }
  function updateItemWithManagedLabels(item, labels) {
    const originalTitle = item.getField("title") || "";
    const originalExtra = item.getField("extra") || "";
    setLabelsOnItem(item, labels);
    const nextTitle = item.getField("title") || "";
    const nextExtra = item.getField("extra") || "";
    return nextTitle !== originalTitle || nextExtra !== originalExtra;
  }
  async function reconcileLabelsOnItems(items) {
    let normalizedCount = 0;
    for (const item of items) {
      if (!shouldUpdateItemLabels(item) || item.isEditable?.() === false) continue;
      const labels = getLabelsFromItem(item);
      if (labels.filter(isBaseLabel).length > 1) continue;
      if (!updateItemWithManagedLabels(item, labels)) continue;
      await saveItemWithInternalGuard(item);
      normalizedCount++;
    }
    return normalizedCount;
  }
  function itemState(item) {
    const title = String(item.getField("title") || "");
    const extra = String(item.getField("extra") || "");
    return JSON.stringify([
      item.deleted,
      getLabelUpdateMode(title, extra),
      getLabelsFromItem(item),
      deriveRecidFromItem(item) ?? externalIdentifiers(item)
    ]);
  }
  async function getBasicItems(scope) {
    const candidates = /* @__PURE__ */ new Map();
    const errors = [];
    const unresolved = /* @__PURE__ */ new Set();
    for (const item of scope ?? await getCurrentScopeItems()) {
      if (!item?.isRegularItem() || item.deleted) continue;
      const { basic } = itemLabels(item);
      if (basic.length > 1) {
        errors.push(`"${item.getField("title")}" has multiple basic labels. Skipped.`);
        for (const label of basic) unresolved.add(label);
      } else if (basic.length === 1) {
        candidates.set(item, basic[0]);
      }
    }
    return { items: [...candidates.keys()], candidates, unresolved, errors };
  }
  async function resolveRoots(store, scope, targets) {
    const { items, candidates, unresolved, errors } = await getBasicItems(scope);
    const all = [.../* @__PURE__ */ new Set([...items, ...targets])];
    const snapshots = new Map(all.map((item) => [item, itemState(item)]));
    const recids = await resolveItemRecids(store, items.length ? all : [], errors);
    const roots = /* @__PURE__ */ new Map();
    for (const [item, label] of candidates) {
      const recid2 = recids.get(item);
      if (!recid2) {
        errors.push(`Could not identify basic paper [${label}] in INSPIRE.`);
        unresolved.add(label);
      } else if (roots.has(label) && roots.get(label) !== recid2) {
        errors.push(`[${label}] identifies different papers. Skipped this label.`);
        unresolved.add(label);
      } else {
        roots.set(label, recid2);
      }
    }
    for (const label of unresolved) roots.delete(label);
    return { items, roots, unresolved, recids, errors, snapshots };
  }
  async function getNextBasicIndex(prefix) {
    const items = await getCurrentScopeItems();
    let maxIndex = 0;
    for (const item of items) {
      if (!item.isRegularItem()) continue;
      const baseLabel = getSingleBaseLabel(getLabelsFromItem(item));
      if (!baseLabel) continue;
      const num = getBasicIndexForPrefix(baseLabel, prefix);
      if (num !== null && num > maxIndex) {
        maxIndex = num;
      }
    }
    return maxIndex;
  }
  function getSingleBaseLabel(labels) {
    const bases = normalizeLabels(labels).filter(isBaseLabel);
    return bases.length === 1 ? bases[0] : null;
  }
  async function markAsBasic(items) {
    const prefix = Settings.basicLabelPrefix;
    if (!/^[A-Za-z]*$/.test(prefix)) {
      showCornerNotification(ADDON_NAME, "Use only letters A\u2013Z or an empty basic label prefix.", "warning");
      return;
    }
    let nextIndex = await getNextBasicIndex(prefix);
    for (const item of items) {
      if (!item.isRegularItem() || item.isEditable?.() === false) continue;
      const currentTitle = item.getField("title");
      const labels = getLabelsFromItem(item);
      if (hasBasicLabel(labels)) {
        Zotero.debug(`[${ADDON_NAME}] Item "${currentTitle}" already marked basic.`);
        continue;
      }
      const label = generateBasicLabel(nextIndex, prefix);
      nextIndex++;
      labels.push(label);
      if (!updateItemWithManagedLabels(item, labels)) {
        continue;
      }
      await saveItemWithInternalGuard(item);
      Zotero.debug(`[${ADDON_NAME}] Marked "${stripLabel(currentTitle)}" as [${label}]`);
    }
  }
  function labelsForRecord(recid2, current, roots, unresolved) {
    const derived = current.derived.filter((label) => {
      const [base, suffix] = label.split("-");
      if (current.basic.includes(base)) return false;
      if (unresolved.has(base)) return true;
      const data = roots.get(base);
      const side = suffix.startsWith("C") ? "citations" : "references";
      return data && (!recid2 || !data.confirmed[side]);
    });
    if (recid2) {
      for (const [base, data] of roots) {
        if (current.basic.includes(base)) continue;
        for (const side of ["references", "citations"]) {
          const index = data[side].get(recid2);
          if (!index) continue;
          const prefix = `${base}-${side === "citations" ? "C" : ""}`;
          if (!data.confirmed[side] && derived.some((label) => label.startsWith(prefix) && /^\d+$/.test(label.slice(prefix.length)))) continue;
          derived.push(prefix + index);
        }
      }
    }
    return normalizeLabels([...current.basic, ...derived]);
  }
  async function numberFromBasics(items, options = {}) {
    const scope = options.scope ?? await getCurrentScopeItems();
    const warnings = [];
    const byLibrary = /* @__PURE__ */ new Map();
    for (const item of items) {
      if (!item?.isRegularItem() || item.deleted) continue;
      if (item.isEditable?.() === false) {
        warnings.push("Skipped a read-only item.");
        continue;
      }
      const title = String(item.getField("title") || "");
      const mode = getLabelUpdateMode(title, String(item.getField("extra") || ""));
      if (mode === "unlabeled" && !options.includeUnlabeled) continue;
      if (mode === "invalid-prefix" || itemLabels(item).basic.length > 1) {
        warnings.push(`"${title.slice(0, 40)}" has an invalid or ambiguous prefix. Left unchanged.`);
        continue;
      }
      const group = byLibrary.get(item.libraryID) ?? [];
      group.push(item);
      byLibrary.set(item.libraryID, group);
    }
    let changed = 0;
    let refreshed = 0;
    const records = /* @__PURE__ */ new Map();
    await withRelationDatabase(warnings, async (store) => {
      for (const [libraryID, targets] of byLibrary) {
        const libraryScope = scope.filter((item) => item.libraryID === libraryID);
        if (!libraryScope.length) {
          warnings.push("Could not read the current view. Labels left unchanged.");
          continue;
        }
        const { items: basics, roots, unresolved, recids, errors, snapshots } = await resolveRoots(store, libraryScope, targets);
        warnings.push(...errors);
        if (!roots.size && !unresolved.size) {
          warnings.push("No basic papers in this view. Use Mark to assign a basic label.");
        }
        const data = /* @__PURE__ */ new Map();
        for (const [label, recid2] of roots) {
          if (typeof addon !== "undefined" && !addon.data.alive) return;
          let record = records.get(recid2);
          if (!record) {
            record = await fetchBaseItemData(store, recid2, warnings);
            records.set(recid2, record);
            if (record.refreshed) refreshed++;
          }
          data.set(label, record);
        }
        const changedSinceLookup = (item) => snapshots.get(item) !== itemState(item);
        if (basics.some(changedSinceLookup)) {
          warnings.push("Basic papers changed during lookup. Run Update again.");
          continue;
        }
        for (const item of targets) {
          if (typeof addon !== "undefined" && !addon.data.alive) return;
          const title = String(item.getField("title") || "").slice(0, 40);
          if (changedSinceLookup(item) || item.deleted || item.isEditable?.() === false) {
            warnings.push(`"${title}" changed during lookup. Left unchanged.`);
            continue;
          }
          const recid2 = recids.get(item);
          if (!recid2 && roots.size) warnings.push(`Could not identify "${title}" in INSPIRE.`);
          try {
            const labels = labelsForRecord(recid2, itemLabels(item), data, unresolved);
            if (!labels.length && !shouldUpdateItemLabels(item)) {
              if (recid2) warnings.push(`No relationship found for "${title}".`);
              continue;
            }
            if (updateItemWithManagedLabels(item, labels)) {
              await saveItemWithInternalGuard(item);
              changed++;
            }
          } catch (err) {
            warnings.push(`Could not update "${title}": ${err}`);
          }
        }
      }
    });
    if (!options.silent) {
      const lines = [];
      if (Settings.offlineMode) {
        lines.push("Offline mode. Used the local database.");
      } else if (records.size) {
        const recent = [...records.values()].filter(
          (record) => !record.refreshed && record.confirmed.references && record.confirmed.citations
        ).length;
        if (refreshed) lines.push(`Refreshed INSPIRE data for ${refreshed} basic paper(s).`);
        if (recent) lines.push(`Reused recent data for ${recent} basic paper(s).`);
      }
      lines.push(`Updated labels on ${changed} item(s).`, ...warnings.slice(0, 5));
      if (warnings.length > 5) lines.push(`\u2026and ${warnings.length - 5} more warnings.`);
      showCornerNotification(ADDON_NAME, lines, warnings.length ? "warning" : "success");
    }
  }
  async function clearLabels(items) {
    let clearedCount = 0;
    for (const item of items) {
      if (!item.isRegularItem() || item.isEditable?.() === false) continue;
      const currentTitle = item.getField("title");
      const strippedTitle = stripLabel(currentTitle);
      let hasChanges = false;
      if (strippedTitle !== currentTitle) {
        item.setField("title", strippedTitle);
        hasChanges = true;
      }
      const extra = item.getField("extra") || "";
      const managedExtra = splitManagedExtra(extra);
      if (extractLabelsFromExtra(extra)) {
        const newExtra = buildManagedExtra(managedExtra.otherLines, [], strippedTitle);
        item.setField("extra", newExtra);
        hasChanges = true;
      }
      if (hasChanges) {
        await saveItemWithInternalGuard(item);
        clearedCount++;
      }
    }
    Zotero.debug(`[${ADDON_NAME}] Cleared labels from ${clearedCount} item(s)`);
  }

  // src/modules/menu.ts
  var MENU_ID_PREFIX = "filerenamer-menu";
  function registerMenu(win = Zotero.getMainWindow()) {
    const doc = win?.document;
    if (!doc) return;
    unregisterMenu(win);
    const itemMenu = doc.getElementById("zotero-itemmenu");
    if (!itemMenu) return;
    const separator = doc.createXULElement("menuseparator");
    separator.id = `${MENU_ID_PREFIX}-separator`;
    itemMenu.appendChild(separator);
    const mainMenu = doc.createXULElement("menu");
    mainMenu.id = `${MENU_ID_PREFIX}-main`;
    mainMenu.setAttribute("label", "FileRenamer");
    itemMenu.appendChild(mainMenu);
    const mainPopup = doc.createXULElement("menupopup");
    mainMenu.appendChild(mainPopup);
    const actions = {
      Update: (items) => numberFromBasics(items, {
        includeUnlabeled: true
      }),
      Mark: markAsBasic,
      Clear: clearLabels
    };
    let busy = false;
    for (const [label, action] of Object.entries(actions)) {
      const command = doc.createXULElement("menuitem");
      command.id = `${MENU_ID_PREFIX}-${label.toLowerCase()}`;
      command.setAttribute("label", label);
      command.addEventListener("command", async () => {
        if (busy) return;
        const items = ZoteroPane.getSelectedItems().filter((item) => item?.isRegularItem?.());
        if (!items.length) return;
        busy = true;
        mainMenu.setAttribute("disabled", "true");
        try {
          if (label === "Update") {
            showCornerNotification("FileRenamer", "Updating INSPIRE relationships and selected labels\u2026", "info", 2500);
          }
          await action(items);
        } catch (err) {
          Zotero.logError(`[FileRenamer] ${label} failed: ${err}`);
          showCornerNotification("FileRenamer", `${label} failed. ${err}`, "error");
        } finally {
          busy = false;
          mainMenu.removeAttribute("disabled");
        }
      });
      mainPopup.appendChild(command);
    }
  }
  function unregisterMenu(win = Zotero.getMainWindow()) {
    const doc = win?.document;
    if (!doc) return;
    const sep = doc.getElementById(`${MENU_ID_PREFIX}-separator`);
    if (sep) sep.remove();
    const main = doc.getElementById(`${MENU_ID_PREFIX}-main`);
    if (main) main.remove();
  }

  // src/modules/itemTreeColumns.ts
  var COLUMN_KEY = "filerenamerLabels";
  var columnRegistered = false;
  function unregisterFileRenamerColumn() {
    const manager = Zotero.ItemTreeManager;
    if (!manager || !manager.unregisterColumn) return;
    try {
      manager.unregisterColumn(COLUMN_KEY);
      columnRegistered = false;
    } catch (e) {
    }
  }

  // src/modules/titleStyler.ts
  var patchedPrototype;
  var patchedMethodName = null;
  var originalRenderMethod = null;
  var patchedOwnMethod = false;
  function getItemsViews() {
    const panes = [];
    try {
      const activePane = Zotero.getActiveZoteroPane?.();
      if (activePane) panes.push(activePane);
    } catch {
    }
    try {
      const allPanes = Zotero.getZoteroPanes?.();
      if (Array.isArray(allPanes)) panes.push(...allPanes);
    } catch {
    }
    const seen = /* @__PURE__ */ new Set();
    const views = [];
    for (const pane of panes) {
      const itemsView = pane?.itemsView;
      if (!itemsView || seen.has(itemsView)) continue;
      seen.add(itemsView);
      views.push(itemsView);
    }
    return views;
  }
  function getItemTitleColor(item) {
    const labels = getLabelsFromItem(item);
    if (hasBasicLabel(labels)) {
      const color = Settings.basicTitleColor.trim();
      if (Settings.highlightBasicTitles && color) {
        return color;
      }
      return null;
    }
    if (hasDerivedLabel(labels)) {
      const color = Settings.derivedTitleColor.trim();
      if (Settings.highlightDerivedTitles && color) {
        return color;
      }
    }
    return null;
  }
  function applyTitleStyle(item, cell) {
    const textSpan = cell.querySelector(".cell-text");
    if (!textSpan || !item || typeof item.isRegularItem !== "function") return;
    const color = getItemTitleColor(item);
    if (color) {
      textSpan.style.setProperty("color", color, "important");
    } else {
      textSpan.style.removeProperty("color");
    }
  }
  function refreshBasicTitleStyling() {
    for (const itemsView of getItemsViews()) {
      try {
        const tree = itemsView?.tree;
        if (typeof tree?.invalidate === "function") {
          tree.invalidate();
        }
      } catch {
      }
    }
  }
  function installBasicTitleStyler() {
    if (patchedPrototype) return;
    const itemsView = getItemsViews()[0];
    if (!itemsView) return;
    const proto = Object.getPrototypeOf(itemsView);
    const methodName = typeof proto?._renderPrimaryCell === "function" ? "_renderPrimaryCell" : typeof proto?._renderCell === "function" ? "_renderCell" : null;
    if (!methodName) return;
    const originalRender = proto[methodName];
    patchedPrototype = proto;
    patchedMethodName = methodName;
    originalRenderMethod = originalRender;
    patchedOwnMethod = Object.prototype.hasOwnProperty.call(proto, methodName);
    proto[methodName] = function(index, data, column) {
      const cell = originalRender.apply(this, arguments);
      if (methodName === "_renderCell" && !column?.primary) {
        return cell;
      }
      try {
        const item = this.getRow?.(index)?.ref;
        applyTitleStyle(item, cell);
      } catch {
      }
      return cell;
    };
  }
  function uninstallBasicTitleStyler() {
    if (!patchedPrototype || !patchedMethodName || !originalRenderMethod) return;
    if (patchedOwnMethod) {
      patchedPrototype[patchedMethodName] = originalRenderMethod;
    } else {
      delete patchedPrototype[patchedMethodName];
    }
    patchedPrototype = null;
    patchedMethodName = null;
    originalRenderMethod = null;
    patchedOwnMethod = false;
  }

  // src/hooks.ts
  var titleStylingPrefObserverIDs = [];
  var itemNotifierID;
  var pendingItemUpdateTimer;
  var itemUpdateFlushInFlight = false;
  var pendingItemIDs = /* @__PURE__ */ new Set();
  var ITEM_UPDATE_DEBOUNCE_MS = 350;
  function ensurePendingItemFlush() {
    if (pendingItemUpdateTimer) {
      return;
    }
    pendingItemUpdateTimer = setTimeout(() => {
      pendingItemUpdateTimer = void 0;
      void flushPendingItemUpdates();
    }, ITEM_UPDATE_DEBOUNCE_MS);
  }
  async function flushPendingItemUpdates() {
    if (itemUpdateFlushInFlight || !pendingItemIDs.size) return;
    const ids = [...pendingItemIDs];
    pendingItemIDs.clear();
    itemUpdateFlushInFlight = true;
    try {
      const items = filterItemsEligibleForLabelUpdate(Zotero.Items.get(ids));
      if (!items.length) return;
      await reconcileLabelsOnItems(items);
      refreshBasicTitleStyling();
    } catch (err) {
      Zotero.logError(`[FileRenamer] Failed title reconciliation: ${err}`);
    } finally {
      itemUpdateFlushInFlight = false;
      if (pendingItemIDs.size) ensurePendingItemFlush();
    }
  }
  function registerItemNotifier() {
    if (itemNotifierID) {
      return;
    }
    try {
      const callback = {
        notify: async (event, type, ids) => {
          if (type !== "item" || event !== "add" && event !== "modify") {
            return;
          }
          for (const id of ids) {
            const itemID = typeof id === "string" ? parseInt(id, 10) : id;
            if (!Number.isFinite(itemID)) {
              continue;
            }
            if (consumeInternalLabelUpdate(itemID)) {
              continue;
            }
            pendingItemIDs.add(itemID);
          }
          if (pendingItemIDs.size) ensurePendingItemFlush();
        }
      };
      itemNotifierID = Zotero.Notifier.registerObserver(
        callback,
        ["item"],
        "zotero-filerenamer-item-notifier"
      );
    } catch (err) {
      Zotero.logError(`[FileRenamer] Failed to register item notifier: ${err}`);
    }
  }
  function unregisterItemNotifier() {
    if (pendingItemUpdateTimer) {
      clearTimeout(pendingItemUpdateTimer);
      pendingItemUpdateTimer = void 0;
    }
    pendingItemIDs.clear();
    if (!itemNotifierID) {
      return;
    }
    try {
      Zotero.Notifier.unregisterObserver(itemNotifierID);
    } catch {
    }
    itemNotifierID = void 0;
  }
  async function onStartup() {
    await Promise.all([
      Zotero.initializationPromise,
      Zotero.unlockPromise,
      Zotero.uiReadyPromise
    ]);
    try {
      Zotero.PreferencePanes.register({
        pluginID: "zotero-filerenamer@user",
        src: rootURI + "content/preferences.xhtml",
        label: "FileRenamer",
        defaultXUL: true
      });
      Zotero.debug("[FileRenamer] Preferences pane registered successfully");
    } catch (err) {
      Zotero.logError("[FileRenamer] Failed to register preferences pane: " + err);
    }
    await onMainWindowLoad(Zotero.getMainWindow());
    Zotero.debug("[FileRenamer] Plugin started");
  }
  async function onMainWindowLoad(_win) {
    registerMenu(_win);
    unregisterFileRenamerColumn();
    installBasicTitleStyler();
    refreshBasicTitleStyling();
    registerItemNotifier();
    if (titleStylingPrefObserverIDs.length === 0 && Zotero.Prefs.registerObserver) {
      const prefNames = [
        `${config.prefsPrefix}.highlightBasicTitles`,
        `${config.prefsPrefix}.labelColor`,
        `${config.prefsPrefix}.highlightDerivedTitles`,
        `${config.prefsPrefix}.derivedTitleColor`
      ];
      titleStylingPrefObserverIDs = prefNames.map(
        (prefName) => Zotero.Prefs.registerObserver(
          prefName,
          () => {
            refreshBasicTitleStyling();
          },
          true
        )
      );
    }
    Zotero.debug("[FileRenamer] Menu registered");
  }
  async function onMainWindowUnload(_win) {
    unregisterMenu(_win);
  }
  function onShutdown() {
    unregisterMenu();
    unregisterItemNotifier();
    for (const observerID of titleStylingPrefObserverIDs) {
      try {
        Zotero.Prefs.unregisterObserver(observerID);
      } catch {
      }
    }
    titleStylingPrefObserverIDs = [];
    uninstallBasicTitleStyler();
    addon.data.alive = false;
    delete Zotero[config.addonInstance];
    Zotero.debug("[FileRenamer] Plugin shut down");
  }

  // src/addon.ts
  var Addon = class {
    constructor() {
      this.data = {
        alive: true,
        config,
        ztoolkit: void 0,
        dialog: void 0
      };
      this.hooks = hooks_exports;
    }
  };
  var addon_default = Addon;

  // src/index.ts
  var basicTool2 = new BasicTool();
  if (!basicTool2.getGlobal("Zotero")[config.addonInstance]) {
    _globalThis.addon = new addon_default();
    defineGlobal("window");
    defineGlobal("document");
    defineGlobal("ZoteroPane");
    defineGlobal("Zotero_Tabs");
    Zotero[config.addonInstance] = addon;
  }
  function defineGlobal(name, getter) {
    Object.defineProperty(_globalThis, name, {
      get() {
        return getter ? getter() : basicTool2.getGlobal(name);
      }
    });
  }
})();
