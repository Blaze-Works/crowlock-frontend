import { D, SVG, mimeType, fileMatchesAccept, toBlob, Notice, truncate, log, Input, Button, wait, fetchWithTimeout, handleError } from '../utils.js';
import Screen from './ui/Screen.js';
import Profile from './ui/Profile.js';
import Modal from './ui/Modal.js';
import Dropdown from './ui/Dropdown.js'
import { loadMessages, sendMessage } from '../impl/messaging.js';

function stringToChunks(str, maxWords) {
	const words = str.trim().split(/\s+/);
	const chunks = [];

	for (let i = 0; i < words.length; i += maxWords) {
		const chunk = words.slice(i, i + maxWords).join(' ');
		chunks.push(chunk);
	}

	return chunks;
}

export default class Chat extends Screen {
	constructor(app) {
		super(app, 'Chat');

		this.size = 4;
		this.loaded = false;
		this.convId = null;

		this.accept = '';
		this.types = [{ i: SVG.image, l: 'Photos', a: 'image/*', t: 'image' }, { i: SVG.video, l: 'Videos', a: 'video/*', t: 'video' }, { i: SVG.file, l: 'Docs', a: '.pdf,.doc,.docx,.txt', t: 'document' }];
	}

	init(node) {
		super.init(!!node);

		if (!this.app.data.userdata) { this.app.navigateTo('/welcome', true); return; }
		if (!node) { this.app.navigateTo('/activity', true); return; }

		this.app.display.nodePos[3].remove();
		this.app.display.addBtn.remove();
		this.app.loader.setHandler(function () { _this.uploadHandler.apply(_this, [...arguments]) });

		this.header.append(
			D('div', D('a', SVG.chevronLeft('h-5 w-5'), 'grid h-10 w-10 place-items-center cursor-pointer rounded-full bg-card').click(() => window.history.back()), 'w-10'),
			D('div', null, 'h-4 w-24 my-auto rounded bg-muted-foreground animate-pulse'),
			D('div', D('div', SVG.shieldCheck('h-4 w-4'), 'grid h-9 w-9 place-items-center rounded-full bg-green-600/15 text-gray-400'), 'w-10 flex justify-end')
		).addClass('flex item-center justify-between');
		this.headerRight.remove();

		this.skeleton = [
			D('div', D('div', [
				D('div', null, 'h-10 w-10 rounded-full bg-muted-foreground animate-pulse'),
				D('div', [D('div', null, 'h-4 w-24 rounded bg-muted-foreground animate-pulse'), D('div', null, 'h-4 w-16 rounded bg-muted-foreground animate-pulse')], 'flex-1 min-w-0 space-y-1')
			], 'flex items-center gap-3'), 'absolute left-0 right-0 h-[66px] mx-4 mb-3 block rounded-2xl p-3 bg-background z-20'),
			D('div', [
				D('div', D('div', D('div',
					D('div', Array.from({ length: 3 }).map(_ => D('div', [
						D('div', [
							D('div', [
								D('div', null, 'h-10 w-10 rounded-full bg-muted-foreground animate-pulse'),
								D('div', [
									D('div', null, 'h-3 w-16 rounded-[12px] bg-muted-foreground'),
									D('div', null, 'h-3 w-10 mt-0.5 rounded-[12px] bg-muted-foreground')
								], 'h-12 w-32 p-2 rounded-xl bg-card animate-pulse')
							], 'flex gap-3 justify-start mb-2'),

							D('div', [
								D('div', [
									D('div', null, 'h-3 w-16 rounded-[12px] bg-muted-foreground'),
									D('div', null, 'h-3 w-10 mt-0.5 rounded-[12px] bg-muted-foreground')
								], 'h-12 w-32 p-2 rounded-xl bg-card animate-pulse'),
							], 'flex justify-end mb-2')

						], 'mx-auto w-full max-w-3xl flex flex-col')
					], 'relative w-full visibility-visible')), 'h-full w-full pt-[72px] overflow-x-hidden overflow-y-auto pointer-coarse:overscroll-y-contain')
					, 'relative flex min-h-0 w-full flex-1 shrink'), 'flex min-h-0 flex-1 flex-col'), 'relative isolate w-full flex-1 flex-col overflow-y-auto'),
				D('div', D('div', D('div', D('div', [
					D('div', null, 'h-6 w-32 rounded-xl bg-muted-foreground animate-pulse'),
					D('div', null, 'h-3 w-40 rounded-xl bg-muted-foreground animate-pulse'),
					D('div', [
						D('div', D('div', null, 'h-7 w-7 rounded-full bg-muted-foreground animate-pulse'), 'flex shrink-0 items-center'), ,
						D('div', [D('div', null, 'h-7 w-[70px] rounded-xl bg-muted-foreground animate-pulse'), D('div', null, 'h-7 w-7 rounded-full bg-muted-foreground animate-pulse')], 'ml-auto flex shrink-0 items-center gap-1.5'),
					], '@container flex items-center gap-1 flex-nowrap')
				], 'flex flex-col bg-background shadow-surface-xl transition-colors duration-150 rounded-xl ease-in-out rounded-6.5 gap-2 p-3 relative z-10'), 'relative z-20'), 'mx-auto w-full max-w-xl flex max-h-[calc(100%-37px)] shrink-0 pb-2 flex-col overflow-visible px-2'), 'flex')
			], 'fs-mask flex min-h-0 w-full flex-grow flex-col overflow-y-auto')
		];

		this.chatScroller = D('div', null, 'relative h-full w-full overflow-x-hidden overflow-y-auto px-2 pointer-coarse:overscroll-y-contain flex flex-col min-h-0 flex-1 shrink');

		this.container.addClass('relative flex flex-col overflow-y-hidden');

		this.empty = this.createEmptyState('No Recent Transactions', 'Create an Escrow to view it\'s history here', 'transaction');

		this.failed = this.createEmptyState('Failed to load chat', 'Something went wrong, have another go?', 'transaction', Button([SVG.reload('size-4'), 'Try again']).click(() => this.reload(true)));
		this.app.display.mainContent.append(this.header, this.container).addClass('h-screen');
		this.app.display.container.find('[data-gradient-overlay]').removeClass('min-h-screen').addClass('h-screen overflow-y-hidden');
		this.convId = node;
		this.reload();

	}

	async reload(force = false) {
		if (!this.opened) return;
		if (force) this.reloadCount = 0;
		if (this.reloadCount >= 4) {
			this.container.removeChildren().append(this.failed);
			this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'linear' });
			return;
		}
		this.empty.remove();
		this.failed.remove();
		this.app.display.nodePos[3].removeChildren();
		this.app.display.addBtn.remove();
		this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'off' });
		this.container.removeChildren().append(this.skeleton);

		if (!this.app.ready) {
			await wait(1000);
			this.reloadCount++;
			this.reload();
			return;
		}

		try {
			const res = await loadMessages(this.convId, { limit: 100 });
			this.messages = res.messages;
			this.participants = res.participants;
			this.container.removeChildren();
		} catch (err) {
			Notice(await handleError(err), 'error');
			if (err.status == 500) { this.container.removeChildren().append(this.failed); return }
			await wait(5000);
			this.reloadCount++;
			this.reload();
			return;
		}
		this.buildContent();
	}

	buildContent() {
		this.header.removeChildren().append(
			D('div', D('a', SVG.chevronLeft('h-5 w-5'), 'grid h-10 w-10 place-items-center cursor-pointer rounded-full bg-card').click(() => this.app.navigateTo('/activity')), 'w-10'),
			D('div', `Chat with @${Object.entries(this.participants).map(q => q[1])[0].username}`, 'my-auto text-gray-400 font-bold'),
			D('div', D('div', SVG.shieldCheck('h-4 w-4'), 'grid h-9 w-9 place-items-center rounded-full bg-green-600/15 text-gray-400'), 'w-10 flex justify-end')
		);

		this.outer = D('div', this.chatScroller, 'fs-mask flex min-h-0 w-full flex-grow flex-col overflow-y-auto');
		this.container.append(this.outer);

		this.buildChatBox();
		this.renderMessages();
	}

	getDateKey(sentAt) {
		const date = new Date(sentAt);
		return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
	}

	getMinuteKey(sentAt) {
		const date = new Date(sentAt);
		return `${this.getDateKey(sentAt)}-${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
	}

	formatDateLabel(sentAt) {
		const date = new Date(sentAt);
		const today = new Date();
		const yesterday = new Date(today);
		yesterday.setDate(today.getDate() - 1);

		if (this.getDateKey(date) === this.getDateKey(today)) return 'Today';
		if (this.getDateKey(date) === this.getDateKey(yesterday)) return 'Yesterday';

		return date.toLocaleDateString(undefined, {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric'
		});
	}

	renderMessages() {
		const sortedMessages = [...this.messages].sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt));
		const lastMessageByMinute = new Map();

		for (const message of sortedMessages) {
			lastMessageByMinute.set(this.getMinuteKey(message.sentAt), message.messageId);
		}

		const content = [];
		let currentDate = null;

		for (const message of sortedMessages) {
			const dateKey = this.getDateKey(message.sentAt);
			if (dateKey !== currentDate) {
				content.push(D('div', this.formatDateLabel(message.sentAt), 'w-full py-3 text-center text-xs font-medium text-muted-foreground'));
				currentDate = dateKey;
			}

			const showTime = lastMessageByMinute.get(this.getMinuteKey(message.sentAt)) === message.messageId;
			content.push(this.buildChatBubble(message, showTime));
		}

		this.chatScroller.removeChildren().append(content);
	}

	buildChatBubble(message, showTime = true) {
		const isSender = message.senderId == this.app.data.userdata.uid;

		const learnEncrpyt = D('button', 'Learn more.', 'text-primary font-sembold tracking-tight').click(() => {
			new Modal(this.app, {
				header: 'Message encrypted',
				content: { text: 'This device was registered to your account after the message was delivered.' },
				btns: { 'Okay': modal => modal.close() }
			});
		});
		const date = new Date(message.sentAt);

		const copyBtn = D('button', SVG.copy('h-3 w-3'), 'relative inline-flex px-2 py-1 typestyle-control-sm rounded-full !p-0 h-7 w-7 shrink-0 group/toolbar-control')
		const dateTime = D('span', `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`, 'text-pretty text-muted text-[10px] whitespace-nowrap mx-2')

		const chunks = message.unavailable ? ['Encrypted message ', learnEncrpyt] : stringToChunks(message.plaintext, 500).map(t => D('p', t, 'ltr'));
		const chunkHolder = D('div', chunks);
		const main = D('div', [
			!isSender && Profile.profileImage(this.app, this.participants[message.senderId]),
			D('div', D('div', D('div', D('div', chunkHolder, `text-pretty line-clamp-4 max-h-48${message.unavailable && ' italic text-muted'}`), 'flex flex-col gap-2'), 'overflow-auto px-4 py-2 user-message-bubble flex flex-col gap-1.5 text-base leading-[1.6] whitespace-pre-wrap transition-colors md:leading-6'), `bg-card${message.unavailable ? '/70' : ''} flex-1 rounded-xl ${!showTime ? 'mb-1' :  isSender ? 'rounded-br-none' : 'rounded-bl-none'}`)
		], 'flex gap-3 justify-start');
		const bottom = showTime
			? D('div', [dateTime], 'hover-feedback flex shrink-0 items-center transition-opacity group-focus-within/user-message:duration-0 group-hover/user-message:duration-0 md:opacity-0 md:group-focus-within/user-message:opacity-100 md:group-hover/user-message:opacity-100 md:has-data-popup-open:opacity-100')
			: null;

		return D('div', D('div', [main, ...(bottom ? [bottom] : [])], `group flex flex-col gap-3 ${isSender ? 'items-end' : 'items-start'}`), `w-full max-w-3xl flex flex-col${message.unavaliable ? ' opacity-70' : ''}`, { 'data-message-id': message.messageId, 'data-message-type': isSender ? 'sender-message' : 'receiver-message' });
	}

	buildChatBox() {
		this.addBtn = Button(SVG.add('w-5 h-5'), 'zinc').removeClass('h-9', 'px-4', 'py-2', 'has-[>svg]:px-3', 'rounded-xl').addClass('!p-2 rounded-full').click(ev => {
			new Dropdown(this.app, this.types.map(({i, l, a}) => { l: [i, () => {
				this.app.display.filePicker.attr({ accept: a })[0].click();
				this.accept = a;
			}] }), ev);
		});

		this.sendBtn = Button(SVG.send('w-5 h-5'), 'zinc').removeClass('h-9', 'px-4', 'py-2', 'has-[>svg]:px-3', 'rounded-xl').addClass('!p-2 rounded-full').click(async () => {
			try {
				const text = this.messageInput.val();
				this.messageInput[0].value = '';
				const result = await sendMessage({ recipientId: Object.keys(this.participants)[0], text });
				this.messages.push({ plaintext: text, unavaliable: false, messageId: result.messageId, senderId: this.app.data.userdata.uid, sentAt: result.sentAt, messageType: 'text' });

				this.chatScroller.removeChildren();
				this.renderMessages();
			} catch (error) {
				Notice(error.message || 'Could not send message.', 'error');
			}
		});

		this.dropper = D('div', null, 'mt-3 flex flex-warp gap-2');
		this.messageInput = D('textarea', null, 'min-h-6 max-h-32 w-full resize-none bg-transparent text-sm text-white outline-none placeholder:text-gray-500', { id: 'chat-input', rows: 1, placeholder: 'Write a message...', 'aria-label': 'Message' }).on('input', event => {
			event.target.style.height = 'auto';
			event.target.style.height = `${event.target.scrollHeight}px`;
		});
		this.inputContainer = D('div', D('div', this.messageInput, 'relative grid w-full flex-1'), 'w-full min-w-0');
		this.q = D('div', [
			// D('div', this.addBtn, 'flex shrink-0 items-center'),
			D('div', this.sendBtn, 'ml-auto flex shrink-0 items-center gap-1.5')
		], 'flex items-center gap-1 flex-nowrap');

		this.textbox = D('div', D('div', D('div', D('div', [this.inputContainer, this.q], 'flex flex-col bg-background shadow-surface-xl transition-all duration-150 rounded-xl ease-in-out rounded-6.5 gap-2 p-3 relative z-10'), 'relative z-20'), 'mx-auto w-full max-w-xl flex max-h-[calc(100%-37px)] shrink-0 pb-2 flex-col overflow-visible px-2'), 'flex');
		this.outer.append(this.textbox);
	}

	async uploadHandler(result, filename, ext) {
		if (!fileMatchesAccept(result, ext, this.accept)) {
			const fileType = this.types.filter(p => p.a == this.accept)[0].t;
			new Modal(this.app, {
				header: 'Unsupported File type',
				content: { text: `Upload a supported ${fileType}` },
				btns: { 'Okay': (modal) => modal.close() }
			});
			return;
		}

		const blob = toBlob(result);

		if (blob.size > 104857600) {
			new Modal(this.app, {
				header: 'Image too large',
				content: { text: 'Upload an file up to 100MB' },
				btns: { 'Okay': (modal) => modal.close() }
			});
			return;
		}

		const src = URL.createObjectURL(blob);
		const kind = mimeType(result).split('/')[0];
		this.textarea.before(this.dropper.append(D('div', [
			SVG.loader('text-gray-400 animate-spin z-10'),
			D('span', `${filename}.${ext}`, 'max-w-[7rem] truncate text-[11px] font-medium text-gray-400')
		], 'relative flex items-center gap-2 rounded-xl border border-gray-400/40 bg-card/20 h-10 px-2.5 py-2')));

		this.sendBtn.addClass('opacity-50 pointer-events-none').removeChildren().append(D('div', SVG.loader('animate-spin'), 'inline-flex items-center justify-center shrink-0 [&;_svg]:h-[20px] [&;_svg]:w-[20px] text-foreground-lighter'), 'Uploading...');

		try {
			this.uploadKey = await uploadFile({ filename: `${filename}.${ext}`, blob });
			this.evidence.push({ name: `${filename}.${ext}`, kind, src, uploadKey: this.uploadKey });
			this.dropper.removeChildren();
		} catch (e) {
			Notice(await handleError(e));
		} finally {
			this.update();
			this.app.display.filePicker.removeAttr('accept');
			this.sendBtn.removeClass('opacity-50', 'pointer-events-none').text('Submit Dispute');
		}
	}

	update() {
		!this.pendingFiles.length && this.dropper.remove();
		this.dropper.removeChildren().append(this.pendingFiles.map((a, i) => D('div', [
			'image' == a.kind ? D('div', ImageWithFallback({ src: a.src }), 'h-8 w-8 rounded-md') :
				SVG[a.kind == 'video' ? 'video' : 'file']('h-4 w-4 text-violet-400'),
			D('span', a.name, 'max-w-[7rem] truncate text-[11px] font-medium text-gray-400'),
			D('button', SVG.close('w-4 h-4'), 'ring-offset-background focus:ring-ring rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0', { type: 'button' }).click(() => { this.pendingFiles = this.pendingFiles.filter((_, idx) => idx !== i); this.update() })
		], 'relative flex items-center gap-2 rounded-xl border border-gray-400/40 bg-card/20 h-10 px-2.5 py-2', { key: i })));
		this.inputContainer.before(this.dropper);
	}

	close() {
		super.close();
		this.app.loader.useDefaultHandler();
	}
}
