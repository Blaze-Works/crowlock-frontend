import { D, Storage, SVG, fetchWithTimeout, ImageWithFallback, log, wait, fromMeta, dataURLtoFile, mimeType, toBlob, handleError, renderError, extractQuery, Notice, Toast, Button } from './utils.js';
import { registerKey } from './impl/messaging.js';
import Dropdown from './components/ui/Dropdown.js';

(function (window) {
	const document = window.document;

	if (document == undefined) {
		throw new Error('A document is required');
	}

	const userAgent = navigator.userAgent;
	const platform = navigator.platform;

	const edge = /Edge\/(\d+)/.exec(userAgent);
	const presto = /Opera\//.test(userAgent);

	const ios = !edge && /AppleWebKit/.test(userAgent) && /isMobile\/\w+/.test(userAgent);
	const android = /Android/.test(userAgent);

	const mobile = ios || android || /webOS|BlackBerry|Opera Mini|Opera Mobi|IEMobile/i.test(userAgent);
	const mac = ios || /Mac/.test(platform);

	function addEventListeners(app) {
		const display = app.display;

		display.addBtn.click(() => app.create.open());
		display.filePicker.change(function () { app.loader.loadFiles(this.files) });

		EQuery(document).click(function (event) {
			let target = event.target.closest('a');
			if (!target) target = event.target.closest('button');
			if (target && (target.hasAttribute('data-navigation') || target.hasAttribute('data-no-hyperlink'))) {
				if (target.hasAttribute('data-no-hyperlink')) event.preventDefault();
				else if (target.tagName === 'a') return;
				target.getAttribute('data-navigation') && app.navigateTo(target.getAttribute('data-navigation'));
			}
		});

		EQuery(document).dragover(function (event) {
			event.preventDefault();
			event.dataTransfer.dropEffect = 'copy';
		}, false);

		EQuery(document).dragenter(function (event) {
			event.preventDefault();
			app.overlay(true);
		}, false);

		EQuery(document).dragend(function (event) {
			event.preventDefault();
			app.overlay(false);
		}, false);

		EQuery(document).dragleave(function (event) {
			event.preventDefault();
			app.overlay(false);
		}, false);

		EQuery(document).drop(function (event) {
			event.preventDefault();
			app.overlay(false);
			if (event.dataTransfer.types[0] === 'text/plain') return;
			if (event.dataTransfer.items) app.loader.loadItemList(event.dataTransfer.items);
			else app.loader.loadFiles(event.dataTransfer.files);
		}, false);

		window.addEventListener('popstate', function (ev) {
			if (app.modals.length > 0) {
				ev.preventDefault();
				app.modals[app.modals.length - 1].close();
				return;
			}
			if (app.currentDrawer !== null) {
				ev.preventDefault();
				app.currentDrawer.close();
				return;
			}
			const state = ev.state || {};
			const path = state.path || window.location.pathname;

			const targetScreen = app.getScreenByPath(path);
			app.currentSegment = path.split('/')[1];
			app.setScreen(targetScreen, path.split('/')[2]);

			if (typeof state.idx === 'number') {
				app._historyIndex = state.idx;
			}
		});
	}

	class Display {
		constructor() {
			const d = this;
			d.error404 = D('div', [
				D('div', [
					D('div', '404', 'text-[303px] max-sm:text-[120px] max-md:text-[150px] max-lg:text-[200px] font-extrabold tracking-tight text-transparent bg-[linear-gradient(90deg,rgba(45,35,95,1)_15%,rgba(143,52,235,1)_50%,rgba(45,35,95,1)_85%)] bg-clip-text', null, '-webkit-text-stroke: #411ec55c 2px;'),
					D('h2', 'Page Not Found', 'text-[51px] max-sm:text-[28px] max-md:text:[36px] pb-2 leading-[1] font-["Urbanist",sans-serif] font-bold text-transparent bg-clip-text bg-[linear-gradient(#f8f8f8_56%,#7670de)]'),
					D('p', 'It seems the page you\'re looking for doesn\'t exist. Lets get you', 'mt-4 text-[15px] leading-[1.8] text-[#a4a7b8] max-w-[430px]'),
					D('p', 'back on track.', 'text-[15px] leading-[1.8] text-[#a4a7b8] max-w-[430px]'),
					D('div', [
						Button('Return to Home', null, { class: 'h-[44px] px-7 rounded-[8px] bg-[#6f4cff] text-white text-[12px] font-semibold border border-[#8b73ff] shadow-[0_8px_25px_rgba(111,76,255,0.45)]', 'data-navigation': './home' })
					], 'flex items-center gap-3 mt-10')
				], 'flex flex-col items-center relative text-center overflow-hidden')
			], 'fixed top-[40%] left-0 right-0 z-50 flex justify-center translate-y-[-50%] gap-4 duration-200 text-gray-400 min-width-[60vw]');
			d.mainContent = D('div', null, 'relative mx-auto flex flex-col min-h-screen pt-6 pb-4', { 'data-slot': 'main' });
			d.addBtn = D('button', [D('div', null, 'absolute inset-0 gradient-primary rounded-full animate-ping opacity-20'), SVG.add('w-6 h-6 text-white relative z-10')], 'fixed bottom-28 right-10 z-20 w-14 h-14 gradient-primary rounded-full shadow-2xl shadow-violet-500/50 flex items-center justify-center group', { tabindex: 0}, 'transform: none');
			d.loginBtn = D('a', 'Login', 'whitespace-nowrap text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*=\'size-\'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive hover:bg-primary/90 h-9 px-4 py-2 has-[>svg]:px-3 hover:from-violet-700 hover:to-purple-700 text-white rounded-xl', { 'data-slot': 'button', href: '/login', 'data-no-hyperlink': '', 'data-navigation': '/login' });
			d.registerBtn = D('a', 'Register', 'whitespace-nowrap text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*=\'size-\'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive hover:bg-primary/90 h-9 px-4 py-2 has-[>svg]:px-3 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white rounded-xl', { 'data-slot': 'button', href: '/register', 'data-no-hyperlink': '', 'data-navigation': '/register' });
			d.activityBtn = D('button', [SVG.bell(''), D('span', null, 'absolute right-2 top-2 h-2 w-2 rounded-full bg-destructive-foreground')], 'relative grid size-10 place-items-center rounded-full bg-transparent hover:text-white text-gray-400 [&_span]:data-[has-unread=false]:hidden', { 'data-has-unread': 'false' });
			d.profileBtn = D('button', SVG.profile('absolute h-8 w-8 transition-colors text-gray-400'), 'relative grid h-10 w-10 place-items-center rounded-full bg-transparent')
			d.nodePos = [
				D('div', null, 'fixed inset-0 bg-gradient-to-br from-violet-950/30 via-black to-black pointer-events-none'),
				D('div', null, 'fixed top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none'),
				D('div', null, 'fixed bottom-0 left-0 w-96 h-96 bg-secondary/10 rounded-full blur-3xl pointer-events-none'),
				D('div', null, 'fixed top-6 right-6 z-30 flex items-center gap-4 z-20')
			];
			d.overlay = D('div', null, 'fixed top-0 left-0 min-h-screen w-full bg-black/40 z-20 overflow-hidden', { 'data-slot': 'overlay' });
			d.filePicker = D('input').attr({ type: 'file', multiple: '', hidden: '' });
			d.container = D('div', [
				D('div', [...d.nodePos, D('div', d.mainContent, 'relative data-[has-form]:h-screen min-h-screen transition-all font-["DM_Sans",sans-serif] before:content-[\'\'] data-[gradient-overlay=off]:before:opacity-0 data-[gradient-overlay=linear]:before:opacity-1 data-[gradient-overlay=radial]:before:opacity-1 before:transition-[opacity] before:duration-500 before:absolute before:inset-0 data-[gradient-overlay=linear]:before:bg-[linear-gradient(180deg,_rgba(26,26,46,0)_0%,_rgba(26,26,46,0.8)_20%,_rgba(26,26,46,1)_100%)] data-[gradient-overlay=radial]:before:blur-3xl data-[gradient-overlay=radial]:before:bg-[radial-gradient(circle_at_50%_0%,_rgba(140,120,242,.8)_0%,_rgba(50,46,107,1)_23%,_rgba(29,27,63,.8),_51%,_rgba(26,26,46,0)_69%,_rgba(18,17,40,1)_97%)]', { 'data-gradient-overlay': 'off' })], 'min-h-screen bg-background-accent text-teritary relative')
			], 'node-0_7_container');
			d.wrapper = D('div', d.filePicker, 'tailwind min-h-screen min-w-screen bg-background-accent text-white select-none');
			d.toastContainer = D('div', null, 'fixed top-0 left-0 right-0 max-h-32 overflow-auto z-50');
		}
	}

	class SplashScreen {
		constructor() {
			this.l = new EQuery.svg();
			this.l.setSize(80, 80).setViewBox(0, 0, 24, 24).addClass('relative z-10 mx-auto').attr({ fill: 'none', stroke: '#8b5cf6', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
			this.l.append(this.l.svgElement('def').append(this.l.svgElement('linearGradient').attr({ id: 'gradient', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }).append(this.l.svgElement('stop').attr({ offset: '0%', 'stop-color': '#8b5cf6' }), this.l.svgElement('stop').attr({ offset: '100%', 'stop-color': '#c084fc' }))));
			this.l.rect(3, 11, 18, 11, 'none', { rx: 2, ry: 2 }).path('M7 11V7a5 5 0 0 1 10 0v4', 'none').path('M12 2 L14 5 L12 8', 'none', { 'stroke-width': 1.5 }).path('M12 2 L10 5 L12 8', 'none', { 'stroke-width': 1.5 });

			this.wrapper = D('div', [
				D('div', null, 'absolute inset-0 bg-gradient-to-br from-violet-950 via-purple-950 to-black animate-[fadeIn_1s_ease-out]'),
				D('div', null, 'absolute top-1/4 left-1/4 w-64 h-64 bg-primary/30 rounded-full blur-3xl animate-[orbPulse_3s_ease-in-out_infinite]'),
				D('div', null, 'absolute bottom-1/4 right-1/4 w-64 h-64 bg-secondary/30 rounded-full blur-3xl animate-[orbPulse_3s_ease-in-out_infinite_.5s]'),

				D('div', [
					D('div', [
						D('div', [
							D('div', [
								D('div', null, 'absolute inset-0 bg-violet-500 rounded-full blur-xl animate-[glowPulse_2s_linear_infinite]')
							], 'absolute inset-0 flex items-center justify-center'), this.l.domElement
						], 'w-24 h-24 relative animate-[rotateY_2s_ease-in-out_.5s_forwards]')
					], 'relative animate-rotate-in'),

					D('div', [
						D('h1', 'CROWLOCK', 'text-4xl tracking-wider bg-gradient-to-r from-violet-400 via-purple-400 to-violet-400 bg-clip-text text-transparent'),
						D('p', 'Where Trading Meets Connection.', 'text-sm text-gray-400 mt-2 tracking-wide animate-[fadeIn_0.8s_ease-out_1.5s_forwards] opacity-0')
					], 'mt-8 text-center animate-[fadeUp_1s_ease-out_1s_forwards] opacity-0'),

					D('div', Array.from({ length: 3 }).map((_, i) => D('div', null, `w-2 h-2 bg-primary-foreground rounded-full animate-[floatUp_1s_ease-in-out_infinite_.${i * 2}s]`)), 'mt-12 flex gap-1 animate-[fadeIn_0.5s_ease-out_2s_forwards] opacity-0')
				], 'relative z-10 flex flex-col items-center')
			], 'h-screen w-screen bg-black flex items-center justify-center fixed top-0 left-0 z-50 overflow-hidden');
		}
	}

	class LoadingManager {
		constructor(onLoad, onProgress, onError) {
			this.isLoading = false;
			this.itemsLoaded = 0;
			this.itemsTotal = 0;
			this.urlModifier = undefined;
			this.handlers = [];

			this.onStart = undefined;
			this.onLoad = onLoad;
			this.onProgress = onProgress;
			this.onError = onError;
		}

		itemStart(url) {
			this.itemsTotal++;
			if (this.isLoading === false) {
				if (this.onStart !== undefined) {
					this.onStart(url, this.itemsLoaded, this.itemsTotal);
				}
			}
			this.isLoading = true;
		}

		itemEnd(url) {
			this.itemsLoaded++;
			if (this.onProgress !== undefined) {
				this.onProgress(url, this.itemsLoaded, this.itemsTotal);
			}
			if (this.itemsLoaded === this.itemsTotal) {
				this.isLoading = false;
				if (this.onLoad !== undefined) {
					this.onLoad();
				}
			}
		}

		itemError(url) {
			if (this.onError !== undefined) {
				this.onError(url);
			}
		}

		resolveURL(url) {
			if (this.urlModifier) {
				return this.urlModifier(url);
			}
			return url;
		}

		setURLModifier(transform) {
			this.urlModifier = transform;
			return this;
		}

		addHandler(regex, loader) {
			this.handlers.push(regex, loader);
			return this;
		}

		removeHandler(regex) {
			const index = this.handlers.indexOf(regex);
			if (index !== -1) {
				this.handlers.splice(index, 2);
			}
			return this;
		}

		getHandler(file) {
			for (let i = 0, l = this.handlers.length; i < l; i += 2) {
				const regex = this.handlers[i];
				const loader = this.handlers[i + 1];
				if (regex.global)
					regex.lastIndex = 0;
				if (regex.test(file)) {
					return loader;
				}
			}
			return null;
		}
	}

	class FileLoader {
		constructor(app) {
			this.app = app;
			this.handler = app.fromFile;
		}

		useDefaultHandler() {
			this.handler = this.app.fromFile;
		}

		setHandler(handler) {
			this.handler = handler;
		}

		loadFile(file) {
			const _this = this;
			let filename = file.name;
			let ext = filename.split('.').pop().toLowerCase();
			let reader = new FileReader();
			reader.onprogress = (event) => {
				let size = `(${Math.floor(event.total / 1000)} KB)`;
				let progress = `${Math.floor((event.loaded / event.total) * 100)}%`;
				log('Loading', filename, size, progress);
			};
			reader.onload = () => {
				this.handler(reader.result, filename.split('.')[0], ext);
			};
			reader.readAsDataURL(file);
		}

		loadFiles(files, filesMap) {
			if (files.length > 0) {
				filesMap = filesMap || this.createFileMap(files);
				let manager = new LoadingManager();
				manager.setURLModifier(function (url) {
					url = url.replace(/^(\.?\/)/, '');
					let file = filesMap[url];
					if (file) {
						log('Loading: ', url);
						return URL.createObjectURL(file);
					}
					return url;
				});
				for (let i = 0; i < files.length; i++) {
					this.loadFile(files[i]);
				}
			}
		}

		createFileMap(files) {
			let map = {};
			for (let i = 0; i < files.length; i++) {
				let file = files[i];
				map[file.name] = file;
			}
			return map;
		}

		loadItemList(items) {
			let _this = this;
			this.getFilesFromItemList(items, function (files, filesMap) {
				_this.loadFiles(files, filesMap);
			});
		}
		
		getFilesFromItemList(items, onDone) {
			let itemsCount = 0;
			let itemsTotal = 0;
			let files = [];
			let filesMap = {};

			function onEntryHandled() {
				itemsCount++;
				if (itemsCount === itemsTotal) {
					onDone(files, filesMap);
				}
			}

			function handleEntry(entry) {
				if (entry.isDirectory) {
					let reader = entry.createReader();
					reader.readEntries(function (entries) {
						for (let i = 0; i < entries.length; i++) {
							handleEntry(entries[i]);
						}
						onEntryHandled();
					});
				} else if (entry.isFile) {
					entry.file(function (file) {
						files.push(file);
						filesMap[entry.fullPath.substr(1)] = file;
						onEntryHandled();
					});
				}
				itemsTotal++;
			}

			for (let i = 0; i < items.length; i++) {
				let item = items[i];
				if (item.kind === 'file') {
					handleEntry(item.webkitGetAsEntry());
				}
			}
		}
	}

	class App {
		constructor(mount) {
			this.VERSION = '0.4.2';
			this.VERSION_NUMBER = 0;
			this._historyIndex = 0;
			this.currentSegment = 'home';
			this.envType = fromMeta('envType');
			this.data = {};
			this.metadata = { name: 'Crowlock', description: 'Escrow FinTech App', url: window.location.host, icons: ['/static/icon.png'] };

			this.modals = [];
			this.mount = mount;
			this.currentScreen = null;
			this.currentDrawer = null;

			this.storage = Storage;
			this.splashScreen = new SplashScreen();
			this.display = new Display(this);
			this.loader = new FileLoader(this);
			mount.append(this.display.wrapper, this.display.toastContainer);
		}

		init() {
			this.inNav = {
				home: this.home,
				transaction: this.transaction,
				market: this.market,
				activity: this.activity,
				profile: this.profile
			};

			this.screens = {
				...this.inNav,
				welcome: this.welcome,
				chat: this.chat,
				product: this.product,
				login: this.login,
				register: this.register,
				recover: this.recover
			};

			addEventListeners(this);
			// this.web3Impl.init();
			//
			this.isStandalone = window.matchMedia('(display-mode: standalone)').matches;
		}

		setScreen(screen, node) {
			if (!screen) {
				this.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'radial' })
				this.display.mainContent.append(this.display.error404);
				return;
			}

			if (this.currentScreen) this.currentScreen.close();
			this.prevScreen = this.currentScreen;
			this.currentScreen = screen;
			// this.currentScreen.init(node);
			!this.currentScreen.isForm && this.display.mainContent.addClass(`max-w-${this.currentScreen.size}xl`);
			this.currentScreen === this.prevScreen && node == this.prevNode && !this.currentScreen.isForm && screen.reload(true);
			this.prevNode = node;
			this.navigation.setActive(this.currentSegment);
			this.display.mainContent.addClass('flex-col pt-6 pb-4').removeClass('h-screen');
			this.display.container.find('[data-gradient-overlay]').removeClass('overflow-hidden').attr({ 'data-gradient-overlay': 'off' }).removeAttr('data-has-form');
			if (this.currentScreen.isForm) {
				this.display.mainContent.addClass('h-full').removeClass('flex-col', 'px-4', 'pt-6', 'pb-4', 'min-h-full');
				this.display.container.find('[data-gradient-overlay]').addClass('overflow-hidden').attr({ 'data-gradient-overlay': 'radial', 'data-has-form': '' });
				this.navigation.hide();
				this.display.nodePos[3].remove();
				this.display.addBtn.remove();
			} else if (this.data && this.data.userdata) {
				this.data.sellerMode && this.display.container.prepend(this.display.addBtn);
				this.currentScreen.headerRight.append(this.display.activityBtn, this.display.profileBtn);
			} else {
				this.display.addBtn.remove();
				this.currentScreen.headerRight.append(this.display.loginBtn, this.display.registerBtn);
			}
			this.currentScreen.init(node);
			document.title = this.currentScreen.title || 'Crowlock';
			window.scrollTo(0, 0);
		}

		getScreenByPath(path) {
			const segment = path.replace(/\?.*/, '').split('/')[1] || 'home';
			if (!this.screens[segment]) log.warn(`Path segment: ${segment} is invalid`);
			return this.screens[segment];
		}

		navigateTo(path, replace = false, search = '') {
			if (!replace) this._historyIndex++;

			const state = { path, search, idx: this._historyIndex };
			const method = replace ? 'replaceState' : 'pushState';
			history[method](state, '', path + (search || ''));
			const targetScreen = this.getScreenByPath(path);
			this.display.mainContent.removeChildren();
			this.currentSegment = path.split('/')[1] || 'home';
			this.setScreen(targetScreen, path.split('/')[2]);
		}

		pushState() {
			this._historyIndex++;
			const path = window.location.pathname;
			const state = { path, idx: this._historyIndex }
			history.pushState(state, '', path);
		}

		overlay() {
			if (arguments.length !== 0) {
				this.display.wrapper[(arguments[0] ? 'append' : 'rmChild')](this.display.overlay);
			} else {
				const exists = this.display.wrapper.find('[data-slot=overlay]').length !== 0;
				this.display.wrapper[(exists ? 'rmChild' : 'append')](this.display.overlay);
			}
		}

		fromFile(result, filename, ext) {
			this.createPostModal[this.app.currentSegment === 'market' ? 'productImage' : 'postImage'] = dataURLtoFile(result, `${filename}.${ext}`);
			if (image !== mimeType(result).split('/')[0]) {
				new Modal(this.app, {
					header: 'Unsupported File type',
					content: { text: 'Upload an image file' },
					btns: { 'Okay': modal => modal.close() }
				});
				return;
			}

			const blob = toBlob(result);

			if (blob.size > 10485760) {
				new Modal(this.app, {
					header: 'Image too large',
					content: { text: 'Upload an image up to 10MB' },
					btns: { 'Okay': modal => modal.close() }
				});
				return;
			}

			const src = URL.createObjectURL(blob);
			const img = D('img', null, 'w-full h-full object-cover', { src: src });
			this.createPostModal.open(this.app.currentSegment === 'market');
			this.createPostModal[this.app.currentSegment === 'market' ? 'productDropper' : 'postDropper'].removeChildren().append(img);
		}

		async fromOAuth(token) {
			const idToken = token.credential;
			let prevText;
			if (app.currentScreen.isForm) {
				app.display.mainContent.find('button').addClass('opacity-50 pointer-events-none');
				try { app.currentScreen.googleBtn.before(app.currentScreen.googlePendingBtn).remove() } catch (e) {}
				prevText = app.currentScreen.submitBtn.text();
				app.currentScreen.submitBtn.text('Logging in...');
			} else {}

			try {
				const response = await fetchWithTimeout('/api/user/google-callback', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ idToken })
				}, 6e4);
				response.data.expiresIn = (new Date() / 1000) + Number(response.data.expiresIn);
				app.data = this.data || {};
				app.data.userdata = response.user;
				app.storage.put('authToken', response.data, response.user.uid);
				if (extractQuery().landing !== undefined) {
					const landingPath = new URL(extractQuery().landing).pathname;
					await app.storage.set(app.data);
					app.navigateTo(landingPath, true);
					app.update();
					return;
				}
				app.reload(true);
			} catch (e) {
				Notice(await handleError(e), 'error');
			} finally {
				if (app.currentScreen.isForm) {
					app.currentScreen.googlePendingBtn.before(app.currentScreen.googleBtn).remove();
					app.display.mainContent.find('button').removeClass('opacity-50', 'pointer-events-none');
					app.currentScreen.submitBtn.text(prevText || 'Login');
				} else {}
			}
		}

		async logoutOAuth() {
			const auth2 = gapi.auth2.getAuthInstance();
			await auth2.signOut();
			await this.logout();
			log('Google user signed out.');
		}

		async fromJSON(json) {
			if (!json || typeof json !== 'object' || Object.keys(json).length === 0) {
				this.display.nodePos[3].addClass('px-4 py-2').append(this.display.loginBtn, this.display.registerBtn);
				return;
			}
			this.data = json;
			if (!this.data.userdata) return;
			if (!this.data.userdata.uid) {
				Notice('Invalid saved state. Clearing...', 'warn');
				await wait(2000);
				this.storage.clear();
				this.reload(true);
			}
			if (this.data && this.data.userdata) {
				await this.update();
				if (this.data.userdata.username === undefined || this.data.userdata.username === '') {
					if (location.pathname === '/register/username') return;
					this.navigateTo('/register/username');
					return;
				}
				if (!this.data.userdata.verification.email) {
					if (location.pathname === '/register/confirm-email') return;
					this.navigateTo('/register/confirm-email');
					return;
				}
				if (!this.data.userdata.avatar == this.data.userdata.avatar === '') {
					if (location.pathname === '/register/avatar') return;
					this.navigateTo('/register/avatar');
					return;
				}
			}
			this.display.activityBtn.click(() => { this.navigateTo('/activity');this.activity.activeTab = 0 });
			// this.currentScreen.headerRight.append(this.display.activityBtn, this.display.profileBtn);
			this.data.sellerMode && this.display.container.prepend(this.display.addBtn);
		}

		async reload(toRoot) {
			await this.storage.set(this.data || {});
			if (toRoot) location = '/';
			else location.reload();
		}

		async logout(toRoot = false) {
			delete this.data.userdata;
			await this.storage.clear();
			await this.storage.clear('authToken');
			if (toRoot) this.reload(true);
			else this.navigateTo('/login', true);
		}

		async update(retry = 0) {
			if (retry == 5) {
				Notice('Failed to fetch user data', 'error');
				return;
			}
			try {
				const response = await fetchWithTimeout('/api/user/fetch', {
					method: 'GET',
					headers: await this.authHeaders()
				});

				this.data.userdata = response.user;
				this.storage.set(this.data);

				this.display.profileBtn.append(D('div', ImageWithFallback({ src: response.user.avatar, alt: response.user.username }), 'h-full w-full rounded-full overflow-hidden z-10'));
				this.display.activityBtn.attr({ 'data-has-unread': String(response.user.hasUnread) });

				this.display.profileBtn.click(ev => {
					new Dropdown(this, [
						{ 'Signed in as': `@${this.data.userdata.username }` },
						{ 'Account Profile': ['settings', () => this.navigeTo('/profile')] },
						{ 'Sign Out': ['log', () => this.logout(true)] }
					], ev)	
				});

				await registerKey(this.data.userdata.uid, this);
				this.ready = true;
			} catch (err) {
				if (err.status === 401) {
					Notice('Session expired, please login again', 'warn');
					this.data = {};
					this.navigateTo('/login', true);
					return;
				} else if (err === 'timedout') {
					Notice('Timed out, failed to update user info', 'warn');
					return;
				}
				Notice(`${await handleError(err)} ${retry} of 5`, 'error');
				await wait(5000);
				await this.update(++retry);
			}
		}

		async authHeaders() {
			if (!this.data.userdata) {
				this.navigateTo(`/login?landing=${this.currentScreen.href}`, true);
				throw new Error('Not authenticated');
			}
			let { idToken, expiresIn, refreshToken } = await this.storage.get('authToken', this.data.userdata.uid);

			const now = new Date() / 1000;
			if (now > (expiresIn - 300)) {
				log('[auth] Token expired. Refreshing...');

				const newToken = await fetchWithTimeout('/api/user/refresh-tokens', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ refreshToken })
				});

				idToken = newToken.id_token;
				expiresIn = now + Number(newToken.expires_in);
				refreshToken = newToken.refresh_token;

				await this.storage.put('authToken', { idToken, expiresIn, refreshToken, uid: this.data.userdata.uid }, this.data.userdata.uid);
			}
			return { 'Authorization': `Bearer ${idToken}`, 'Content-Type': 'application/json' }
		}
	}

	/**
	 * Initializes the application when the document is ready.
	 */
	EQuery(async function () {
		const mount = EQuery('#root');
		const app = window.app = new App(mount);
		const d = app.display;
		log(`Crowlock v${app.VERSION}`);

		d.wrapper.append(app.splashScreen.wrapper);

		const componentList = {
			active: './components/active.js',
			activity: './components/activity.js',
			chat: './components/chat.js',
			create: './components/create.js',
			dispute: './components/dispute.js',
			home: './components/home.js',
			market: './components/market.js',
			payment: './components/payment.js',
			product: './components/product.js',
			profile: './components/profile.js',
			review: './components/review.js',
			transaction: './components/transaction.js',
			navigation: './components/navigation.js',
			welcome: './components/welcome.js',
			login: './components/forms/login.js',
			register: './components/forms/register.js',
			recover: './components/forms/recover.js'
		};

		async function loadAppComponents() {
			let cachePath;
			log('Loading app modules');
			try {
				let importPromises;
				const keys = Object.keys(componentList);

				if (app.envType === 'production') {
					const modulesGlob = import.meta.glob(['./components/*.js', './components/forms/*.js']);//*/
					importPromises = keys.map(key => {
						const path = componentList[key];
						cachePath = path;

						return modulesGlob[path]();
					});
				} else importPromises = keys.map(key => import(componentList[key]));

				const modules = await Promise.all(importPromises);

				modules.forEach((module, index) => {
					const key = keys[index];
					cachePath = componentList[key];
					app[key] = new (module.default)(app);
				});

				app.init();
				app.navigation.init();

				log('App components loaded: ', app.inNav);

			} catch (err) {
				log.error('Failed to load components:', err);
				d.container.removeChildren().append(D('div', [
					D('div', [app.splashScreen.l.domElement.cloneNode(true)], 'w-24 h-24 mb-2'),
					D('div', 'Failed to load components:', 'text-red-500 text-md font-[monospace]'), renderError(err),
					D('div', ['Target Component: ', D('strong', cachePath)], 'text-red-500 text-sm font-[monospace]')
				], 'h-screen w-screen bg-black flex flex-col items-center justify-center fixed top-0 left-0 z-50 overflow-hidden'));
				d.wrapper.append(d.container);
				throw new Error('Application halted.');
			} finally {
				app.splashScreen.wrapper.addClass('animate-fadeOut');
				await wait(400);
				app.splashScreen.wrapper.remove();
			}
		}

		await app.storage.init({ name: 'keyPairs', keyPath: 'deviceId' }, { name: 'sessionKeys', keyPath: 'conversationId' }, { name: 'deviceMeta', keyPath: 'uid' }, { name: 'authToken' });
		await loadAppComponents();
		d.wrapper.append(d.container);

		log('Reading from localdb...')
		const state = await app.storage.get();
		app.fromJSON(state);
		app.data.alpha && Toast([SVG.alert('w-5 h-5'), 'This app is still in development, be careful with sensistive information'], 'warn');
		Object.assign(app.data, await fetchWithTimeout('/api/additionals'));
		app.storage.set(app.data);

		window.google?.accounts.id.initialize({
			client_id: app.data.OAUTH_CLIENTID,
			callback: app.fromOAuth,
			ux_mode: 'popup',
			use_fedcm_for_prompt: false
		});

		// initialize history index and state
		app._historyIndex = app._historyIndex || 0;
		history.replaceState({ path: window.location.pathname, search: window.location.search, idx: app._historyIndex }, '', window.location.pathname + window.location.search);
		if (window.location.pathname !== '/') {
			app.navigateTo(window.location.pathname, true, window.location.search);
		} else {
			app.navigateTo(app.data.userdata ? '/home' : '/welcome', true);
		}
	});

	if ('serviceWorker' in navigator) {
		try {
			navigator.serviceWorker.register('/sw.js');
		} catch (error) {
			log.error(error);
		}
	} else log.warn('ServiceWorker not supported');
})(window);
