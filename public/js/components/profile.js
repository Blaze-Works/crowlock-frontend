import { D, SVG, Button, ImageWithFallback, Notice, truncate, wait, fetchWithTimeout, handleError } from '../utils.js';
import { Input, uploadFile } from '../utils.js';
import Screen from './ui/Screen.js';
import Profile from './ui/Profile.js';
import Dropdown from './ui/Dropdown.js';
import Modal from './ui/Modal.js';

async function cropAvatar(file, zoom = 1) {
	const bitmap = await createImageBitmap(file);
	const side = Math.min(bitmap.width, bitmap.height) / zoom;
	const sx = (bitmap.width - side) / 2;
	const sy = (bitmap.height - side) / 2;
	const size = 512;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const context = canvas.getContext('2d');
	context.fillStyle = '#18181b';
	context.fillRect(0, 0, size, size);
	context.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
	bitmap.close();
	return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not process the profile picture')), 'image/jpeg', 0.9));
}

export default class ProfileScreen extends Screen {
	constructor(app) {
		super(app, 'Profile');
		this.size = 3;
		this.loaded = false;
	}

	init() {
		super.init();

		if (!this.app.data.userdata) {
			this.app.navigateTo('/welcome', true);
			return;
		}

		this.reloadCount = 0;
		this.header.prepend(D('div', [
			D('h1', 'Profile', 'text-2xl bg-gradient-to-r from-violet-400 to-purple-400 bg-clip-text text-transparent'),
			D('p', 'Manage your account', 'text-gray-400 text-sm mt-1')
		], 'flex flex-col gap-1'));

		this.skipBtn = Button(['Skip.to saved data', SVG.home('w-5 h-5 transition-colors text-white')]).addClass('fixed right-12 top-12 z-50 animate-slideRight').click(() => { this.reloadCount = 999;this.reload();this.skipBtn.remove(); });
		this.container.addClass('space-y-6');

		this.profileSkeleton = D('div', [
			D('div', [
				D('div', null, 'absolute inset-0 bg-black/20'),
			], 'h-32 bg-gray-800 rounded-t-2xl relative overflow-hidden'),

			D('div', [
				D('div', [
					D('div', null, 'w-24 h-24 border-4 border-zinc-900 rounded-full overflow-hidden'),
					D('div', [
						D('div', [
							D('div', null, 'text-xl bg-gray-800 rounded'),
						], 'flex items-center gap-2 mb-1'),
						D('div', null, 'h-5 w-[60%] bg-gray-800 rounded')
					], 'flex-1 mt-14')
				], 'flex items-end gap-4 -mt-12 mb-4'),
				D('div', Array.from({ length: 4 }).map(() =>
					D('div', [
						D('div', null, 'h-5 w-[60%] bg-gray-800 rounded mb-1'),
						D('div', null, 'h-4 w-[40%] bg-gray-800 rounded')
					], 'text-center p-2 bg-black/40 rounded-lg')
				), 'grid grid-cols-4 gap-2 mb-4'),
				D('div', null, 'flex items-center justify-between p-3 bg-gray-800 rounded')
			], 'bg-background rounded-b-2xl border border-border/20 p-5 pt-0')
		], 'relative top-0 mb-6 pt-4 animate-pulse');

		this.tokensSkeleton = D('div', Array.from({ length: 2 }).map(() => D('div', [
			D('div', D('div', null, 'w-20 h-5 bg-gray-800 rounded'), 'mb-2'),
			D('div', D('div', null, 'w-16 h-8 bg-gray-800 rounded'), 'mb-1'),
			D('div', D('div', null, 'w-24 h-3 bg-gray-800 rounded'), 'mt-1')
		], 'p-4 bg-background rounded-xl border border-border/20')), 'grid grid-cols-2 gap-3 mb-6 animate-pulse');

		this.achievementsSkeleton = D('div', [
			D('div', D('div', null, 'w-32 h-5 bg-gray-800 rounded'), 'mb-3'), ...Array.from({ length: 2 }).map(() =>
			D('div', [
				D('div', D('div', null, 'w-10 h-10 bg-gray-800 rounded-full'), 'mb-2'),
				D('div', D('div', null, 'w-16 h-4 bg-gray-800 rounded'), '')
			], 'flex items-center gap-3 p-3 bg-background rounded-xl border border-border/20')
		)], 'mb-6 animate-pulse');

		this.tabsSkeleton = D('div', [
			D('div', Array.from({ length: 3 }).map(() => D('div', null, 'w-16 h-8 bg-gray-800 rounded')), 'w-full bg-background border border-border/20 rounded-xl p-1 flex gap-1'),
			D('div', Array.from({ length: 3 }).map(() => D('div', D('div', null, 'w-full h-32 bg-gray-800 rounded'), 'aspect-square rounded-lg overflow-hidden mb-1')), 'grid grid-cols-3 gap-1 mt-4')
		], 'animate-pulse');

		this.failed = this.createEmptyState('Failed to load account Profile', 'Something went wrong, have another go?', 'profile', Button([SVG.reload('size-4'), 'Try again']).click(() => this.reload(true)));
		this.app.display.mainContent.append(this.header, this.container);
		this.reload();
	}

	async reload(force = false) {
		if (!this.opened) return;
		if (!force && this.loaded) { this.buildContent(); return; }
		if (force) this.reloadCount = 0;
		if (this.reloadCount >= 4 && !force) {
			if (this.app.data.profile !== undefined) {
				this.container.removeChildren();
				this.buildContent();
				this.loaded = true;
				Notice('Profile data may not be up to date', 'warn');
				return;
			}
			this.container.removeChildren().append(this.failed);
			this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'linear' });
			return;
		}
		this.failed.remove();
		this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'off' });
		this.container.removeChildren().append(this.profileSkeleton, this.tokensSkeleton, this.achievementsSkeleton, this.tabsSkeleton);

		if (!this.app.ready) {
			await wait(1000);
			this.reloadCount++;
			this.reload();
			return;
		}

		try {
			const data = await fetchWithTimeout('/api/user/profile', {
				method: 'POST',
				headers: await this.app.authHeaders()
			});

			this.app.data.profile = data.profile || {};
			this.app.data.userdata = data.user;

			this.profileSkeleton.remove()
			this.tokensSkeleton.remove();
			this.achievementsSkeleton.remove();
			this.tabsSkeleton.remove();
			this.skipBtn.remove();
			this.app.storage.set(this.app.data);
			this.loaded = true;
		} catch (err) {
			Notice(await handleError(err), 'error');
			if (err.status == 500) {
				this.container.removeChildren().append(this.failed);
				this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'linear' });
				return;
			}
			await wait(2000);
			!!(this.app.data.profile && this.app.data.alpha) && this.container.after(this.skipBtn);
			this.reloadCount++;
			this.reload();
			return;
		}

		this.buildContent();
	}

	buildContent() {
		const modeCheck = D('input', null, 'ml-auto', { type: 'checkbox', name: 'mode', checked: this.app.data.sellerMode || false });
		modeCheck.change(() => {
			this.app.data.sellerMode = modeCheck[0].checked;
			this.app.reload();
		});
		
		this.container.removeChildren();
		this.profile = D('div', [
			D('div', [
				D('div', null, 'absolute inset-0 bg-black/20'),
				D('div', null, 'absolute -right-8 top-2 h-20 w-20 rounded-full bg-white/10 blur-3x1'),
				D('div', [
					D('button', SVG.settings('w-5 h-5'), 'bg-black/30 backdrop-blur-sm text-white hover:bg-black/50 rounded-full').click(ev => {
						new Dropdown(this.app, [
							{ 'Signed in as': `@${this.app.data.userdata.username }` },
							{ 'Profile Settings': ['settings', () => this.openSettings()] },
							{ 'Sign Out': ['log', () => this.app.logout(true)] }
						], ev)
					})
				], 'absolute top-2 right-2')
			], 'h-32 bg-gradient-to-r from-violet-600 via-purple-600 to-violet-600 rounded-t-2xl relative overflow-hidden'),

			D('div', [
				D('div', [
					D('div', [
						ImageWithFallback({ src: this.app.data.userdata.avatar, alt: 'Profile' }).addClass('rounded-full'),
						this.app.data.userdata.verified && D('span', SVG.badgeCheck('w-5 h-5 text-violet-400'), 'absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-background text-white shadow-glow')
					], 'relative w-24 h-24 bg-background border-4 z-[4] border-background rounded-full'),
					D('div', [
						D('div', [
							D('h2', `${this.app.data.userdata.firstname} ${this.app.data.userdata.lastname}`, 'text-xl text-white')
						], 'flex items-center gap-2 mb-1'),
						D('p', `@${this.app.data.userdata.username}${this.app.data.userdata.verified ? ' • Verified' : ''}`, 'text-muted text-sm')
					], 'flex-1 mt-16')
				], 'flex items-center gap-4 -mt-14'),
				D('div', [
					{ label: 'Products', value: this.app.data.profile.stats.products },
					{ label: 'Reviews', value: this.app.data.profile.reviews.length },
					{ label: 'Followers', value: this.app.data.profile.stats.followers },
					{ label: 'Following', value: this.app.data.profile.stats.following }
				].map(stat =>
					D('div', [
						D('div', truncate(stat.value).toString(), 'text-white mb-1'),
						D('div', stat.label, 'text-xs text-muted')
					], 'text-center p-2 bg-black/40 rounded-lg', { 'data-key': stat.label })
				), 'grid grid-cols-4 gap-2'),
				D('div', [
					D('div', [
						SVG.product('w-5 h-5 text-violet-400'),
						D('label', 'Seller Mode', 'text-sm text-white')
					], 'flex items-center gap-2'), modeCheck
				], 'flex items-center justify-between p-3 bg-black/40 rounded-xl border border-border/20')
			], 'bg-background rounded-b-2xl border border-border/20 p-5 pt-0 space-y-4')
		], 'relative top-0 pt-4 animate-slide-down');

		this.tokens = D('div', [
			D('div', [
				D('div', [
					SVG.star('w-5 h-5 text-yellow-300'),
					D('span', 'Crow Tokens', 'text-sm text-white/80')
				], 'flex items-center gap-2 mb-2'),
				D('p', truncate(this.app.data.profile.stats.crowTokens.total).toString(), 'text-2xl text-white'),
				D('p', `+${this.app.data.profile.stats.crowTokens.inc} this month`, 'text-xs text-white/60 mt-1')
			], 'p-4 bg-gradient-to-br from-violet-600 to-purple-600 rounded-xl shadow-lg shadow-violet-500/30'),
			D('div', [
				D('div', [
					SVG.star('w-5 h-5 text-yellow-400'),
					D('span', 'Rating', 'text-sm text-gray-400')
				], 'flex items-center gap-2 mb-2'),
				D('p', this.app.data.profile.stats.rating.toString(), 'text-2xl text-white'),
				D('p', `${this.app.data.profile.stats.totalSales} sales`, 'text-xs text-gray-500 mt-1')
			], 'p-4 bg-background rounded-xl border border-border/20')
		], 'grid grid-cols-2 gap-3 animate-fade-in', null, 'animation-delay: 0.1s');

		this.verification = D('div', [
			D('h3', 'Verification', 'text-white mb-3'),
			D('div',  [
				{ label: 'Email address', value: this.app.data.userdata.verification.email, fn: () => {} },
				{ label: 'Phone number', value: 'Not avaliable'/* this.app.data.userdata.verification.phone */, fn: () => {} },
				{ label: 'Government ID', value: 'Not avaliable'/* this.app.data.userdata.verification.govId */, fn: () => {} },
				{ label: 'Home Address', value: 'Not avaliable'/* this.app.data.userdata.verification.address */, fn: () => {} }
			].map(item =>
				D('div', [
					D('span', item.label, 'flex-grow text-md font-medium text-muted'),
					D('div', item.value, 'rounded-full px-2 py-0.5 text-[10px] font-semibold data-[state=Verified]:text-success-foreground data-[state=Verified]:bg-success/20 text-destructive-foreground bg-destructive/20', { 'data-state': item.value }),
					item.value !== 'Verified' && D('div', SVG.arrowUpRight('w-5 h-5'), 'ml-2 cursor-pointer hover:text-gray-400').click(item.fn)
				], 'flex items-center justify-between rounded-2xl border border-border/20 bg-black/40 p-3')
			), 'bg-background rounded-2xl border border-border/20 p-5 mt-2 space-y-2')
		], 'animate-fade-in', null, 'animation-delay: 0.2s');

		this.achievements = D('div', [
			D('h3', 'Achievements', 'text-white mb-3'),
			D('div', this.achievementBuilder(this.app.data.profile.achievements), 'grid grid-cols-2 gap-2 [&:has(div:nth-child(1):last-child)]:grid-cols-1')
		], 'animate-fade-in', null, 'animation-delay: 0.3s');

		this.settings = D('div', [
			D('h3', 'Settings', 'text-white mb-3'),
			D('div', [
				{ i: SVG.bell, l: 'Notifications', h: 'Push, email', fn: () => this.openNotifications() },
				{ i: SVG.shieldCheck, l: 'Security', h: 'Payment PIN, password, 2FA', fn: () => this.openSecurity() },
				{ i: SVG.settings, l: 'Preferences', h: 'Unavailable', fn: () => Notice('Preferences are not available yet.', 'warn') },
				{ i: SVG.circleQuestion, l: 'Support', h: 'Help center, feedback & policies', fn: () => this.openSupport() }
			].map(item => D('button', [
					D('div', item.i('h-4.5 w-4.5'), 'grid h-10 w-10 place-items-center rounded-xl bg-accent/20 text-white'),
					D('div', [D('p', item.l, 'text-[13px] font-semibold text-muted'), D('div', item.h, 'text-[11px] text-muted/70')], 'flex-1'),
					SVG.chevronRight('h-4 w-4 text-muted-foreground')
				], 'flex items-center gap-3 w-full p-3.5 text-left').click(item.fn)
			), 'divide-y divide-violet-400/20 rounded-2xl border border-violet-400/20 bg-background overflow-hidden space-y-2')
		], 'animate-fade-in', null, 'animate-delay: 0.4s');

		this.container.append(this.profile, this.verification, this.achievements, this.settings, D('button', [SVG.log('h-4 w-4'), ' Logout'], 'mt-5 mb-6 flex h-13 w-full items-center justify-center gap-2 rounded-2xl border border-destructive-foreground/25 bg-destructive-foreground/10 py-3.5 text-sm font-semibold text-destructive-foreground hover:bg-destructive-foreground hover:text-white hover:border-red-500 hover:cursor-pointer transition-[0.3s]').click(() => this.app.logout()));
	}

	achievementBuilder(achievements) {
		if (achievements.length == 0) return this.createEmptyState('No achievements obtained', '');
		return achievements.map(achievement => D('div', [
			SVG[achievement.icon](`w-5 h-5 text-[${achievement.color}]`),
			D('span', achievement.name, 'text-sm text-white')
		], 'flex items-center gap-3 p-3 bg-background rounded-xl border border-border/20'));
	}

	postBuilder(posts) {
		if (posts.length == 0) return this.createEmptyState('No posts found', 'You haven\'t made any posts', 'post', Button([SVG.add('size-4'), 'Create one']).click(() => this.app.createPostmodal.open()));
		return posts.map(post => D('div', [
			D('div', SVG.ellipsis('w-4 h-4 [&>circle]:fill-gray-100'), 'absolute right-4 top-4 rounded-full p-1 bg-black/20').click(e => new Dropdown(this.app, {
				'Edit': ['edit', () => this.openPostEdit(post.id)],
				'Delete': ['delete', () => this.requestPostDelete(post.id)]
			}, e)),
			Profile.post(this.app, post.user),
			post.image && D('div', [ImageWithFallback({ src: post.image }), D('div', null, 'absolute inset-0 bg-gradient-to-t from-violet-900/50 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300')], 'relative w-full overflow-hidden'),
			D('div', [
				D('div', [
					D('p', post.content, 'text-sm')
				], 'select-text'),
				D('div', [
					D('div', [
						D('button', [SVG.heart('w-5 h-5 text-gray-400 hover:text-red-400'), D('span', post.likes.length.toString(), 'text-sm')], 'flex items-center gap-2 text-gray-400 transition-colors'),
						D('button', [SVG.messageCircle('w-5 h-5 text-gray-400 hover:text-violet-400'), D('span', post.replyCount.toString(), 'text-sm')], 'flex items-center gap-2 text-gray-400 hover:text-violet-400 transition-colors', { 'data-navigation': `/home/${post.id}` }),
						D('button', [SVG.share('w-5 h-5 text-gray-400 hover:text-violet-400'), D('span', post.shareCount.toString(), 'text-sm')], 'flex items-center gap-2 text-gray-400 transition-colors pointer')
					], 'flex items-center gap-6'), , D('div', post.createdAt, 'text-xs text-gray-400')
				], 'flex items-center justify-between pt-2')
			], 'p-4 space-y-3')
		], 'relative bg-gradient-to-br from-zinc-900 to-zinc-950 rounded-2xl overflow-hidden border border-border/20 animate-fadeIn', { 'data-post': post.id }));
	}

	productsBuilder(products) {
		if (products.length == 0) return this.createEmptyState('No products found', 'There\'re no listed products here', 'product', Button([SVG.add('size-4'), 'Create a listing']).click(() => this.app.create.open()));
		return products.slice(0, 4).map(product => D('div', [
			ImageWithFallback({ src: product.image, alt: 'Product' }),
			D('div', [
				D('span', product.price, 'bg-primary text-white px-2 py-1 rounded text-xs')
			], 'absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center')
		], 'aspect-square rounded-lg overflow-hidden border border-border/20 relative group cursor-pointer'));
	}

	reviewsBuilder(reviews) {
		if (reviews.length == 0) return this.createEmptyState('No reviews yet', 'Reviews come from your buyers, try ...', 'reviews');
		return reviews.map(review => D('div', [
			D('div', [
				Profile.profileImage(this.app, review.user),
				D('div', [
					D('div', [
						D('span', review.user.username, 'text-sm text-white'),
						D('span', review.date, 'text-xs text-gray-500')
					], 'flex items-center justify-between mb-1'),
					D('div', Array.from({ length: 5 }).map((_, i) =>
						SVG.star(`w-3 h-3 ${i < review.rating ? 'text-yellow-400' : 'text-gray-600'}`)
					), 'flex gap-1 mb-2'),
					D('p', review.comment, 'text-sm text-gray-400')
				], 'flex-1')
			], 'flex items-start gap-3 mb-2')
		], 'p-4 bg-background rounded-xl border border-border/20'));
	}

	openSettings() {
		const user = this.app.data.userdata || {};
		const inputClass = 'h-10 w-full rounded-lg border border-border/20 bg-black/40 px-3 text-sm text-white outline-none placeholder:text-gray-500 focus:border-border/60';
		const field = (label, control) => D('label', [D('span', label, 'mb-1.5 block text-xs font-medium text-gray-300'), control], 'block');

		this.settingsFile = D('input', null, '!hidden', { type: 'file', accept: 'image/jpeg,image/png,image/webp' }).on('change', () => {
			this.selectProfileImage(this.settingsFile[0].files[0]);
			this.settingsFile.val('');
		});
		this.profileImagePreview = // D('img', null, 'h-28 w-28 rounded-full object-cover', {
		ImageWithFallback({
			src: user.avatar && (String(user.avatar).startsWith('http') || String(user.avatar).startsWith('blob') ? user.avatar : `https://crowlock.onrender.com/${user.avatar}`),
			alt: 'Profile picture preview'
		});
		this.profileImageError = D('p', null, '!hidden mt-2 text-xs text-red-300');
		this.profileZoom = D('input', null, '!hidden w-full accent-violet-500', { type: 'range', min: '1', max: '2.5', step: '0.1', value: '1' });
		this.profileZoom.on('input', () => {
			if (this.profileImagePreview[0].src) this.profileImagePreview.css(`transform: scale(${this.profileZoom.val()})`);
		});

		this.profileDropzone = D('button', [
			D('div', [this.profileImagePreview], 'relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-4 border-zinc-900'),
			D('div', [SVG.upload('h-5 w-5 text-violet-300'), D('span', 'Choose or drop a photo', 'text-sm font-medium text-white'), D('span', 'JPEG, PNG or WebP · up to 10 MB', 'text-[10px] text-gray-500')], 'flex flex-col items-center justify-center gap-1 text-center')
		], 'flex w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-violet-400/40 bg-black/20 px-4 py-5 transition hover:border-violet-300/70', { type: 'button' }).click(() => this.settingsFile[0].click());
		this.profileDropzone.dragover(event => { event.preventDefault(); this.profileDropzone.addClass('border-violet-300'); });
		this.profileDropzone.dragleave(() => this.profileDropzone.removeClass('border-violet-300'));
		this.profileDropzone.drop(event => { event.preventDefault(); this.profileDropzone.removeClass('border-violet-300'); this.selectProfileImage(event.dataTransfer.files[0]); });

		this.firstnameInput = Input({ class: inputClass, value: user.firstname || '', maxlength: 50, placeholder: 'First name', autocomplete: 'given-name' });
		this.lastnameInput = Input({ class: inputClass, value: user.lastname || '', maxlength: 50, placeholder: 'Last name', autocomplete: 'family-name' });
		this.usernameInput = Input({ class: inputClass, value: user.username || '', maxlength: 30, placeholder: 'username', autocomplete: 'username' }).on('input', () => {
			this.usernameInput.val(this.usernameInput.val().toLowerCase().replace(/[^a-z0-9._-]/g, ''));
		});
		this.bioInput = D('textarea', null, `${inputClass} min-h-24 resize-y py-2`, { maxlength: 240, placeholder: 'Tell people about yourself...', rows: 4 });
		this.bioInput.text(user.bio || '');
		this.bioInput.on('input', () => this.bioCount.text(`${this.bioInput.val().length} / 240`));
		this.bioCount = D('span', `${(user.bio || '').length} / 240`, 'text-[10px] text-gray-500');
		this.settingsError = D('p', null, '!hidden rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-xs text-red-200');

		const content = D('div', [
			this.settingsFile,
			this.profileDropzone,
			D('div', [D('span', 'Crop zoom', 'text-[10px] text-gray-500'), this.profileZoom], '!hidden items-center gap-3'),
			this.profileImageError,
			D('div', [field('First name', this.firstnameInput), field('Last name', this.lastnameInput)], 'grid grid-cols-2 gap-3'),
			field('Username', D('div', [D('span', '@', 'pl-3 text-gray-500'), this.usernameInput], 'flex items-center rounded-lg border border-border/20 bg-black/40 focus-within:border-border/60 [&>input]:border-0 [&>input]:bg-transparent')),
			field('Bio', D('div', [this.bioInput, D('div', [this.bioCount], 'mt-1 text-right')], 'block')),
			this.settingsError
		], 'space-y-4');

		this.settingsModal = new Modal(this.app, {
			header: 'Profile Settings',
			content: { html: content },
			btns: {
				'Save changes': () => this.saveProfileSettings()
			}
		});
	}

	async selectProfileImage(file) {
		this.profileImageError.addClass('!hidden');
		if (!file) return;
		if (!file.type.startsWith('image/')) {
			this.profileImageError.removeClass('!hidden').text('Choose a JPEG, PNG, or WebP image.');
			return;
		}
		if (file.size > 10 * 1024 * 1024) {
			this.profileImageError.removeClass('!hidden').text('The selected image is larger than 10 MB.');
			return;
		}
		try {
			const bitmap = await createImageBitmap(file);
			const { width, height } = bitmap;
			bitmap.close();
			if (width < 360 || height < 360) {
				this.profileImageError.removeClass('!hidden').text(`Image resolution is ${width} x ${height}; minimum is 360 x 360 px.`);
				return;
			}
			if (this.profileImageObjectUrl) URL.revokeObjectURL(this.profileImageObjectUrl);
			this.profileImageObjectUrl = URL.createObjectURL(file);
			this.profileImagePreview.attr({ src: this.profileImageObjectUrl }).css('transform: scale(1)');
			this.profileZoom.val('1').parent().removeClass('!hidden').addClass('flex');
			this.profileImageFile = file;
		} catch (error) {
			this.profileImageError.removeClass('!hidden').text('This image could not be opened.');
		}
	}

	async saveProfileSettings() {
		const firstname = this.firstnameInput.val().trim();
		const lastname = this.lastnameInput.val().trim();
		const username = this.usernameInput.val().trim().replace(/^@/, '').replace(/[^a-z0-9._-]/g, '');
		const bio = this.bioInput.val().trim();
		if (!firstname) return this.settingsError.removeClass('!hidden').text('First name is required.');
		if (!username) return this.settingsError.removeClass('!hidden').text('Username is required.');

		const saveButton = this.settingsModal.bottom.find('button')[0];
		const original = saveButton.textContent;
		saveButton.disabled = true;
		saveButton.textContent = 'Saving...';
		this.settingsError.addClass('!hidden');
		try {
			let avatar;
			if (this.profileImageFile) {
				const avatarBlob = await cropAvatar(this.profileImageFile, Number(this.profileZoom.val()) || 1);
				avatar = await uploadFile({
					filename: this.profileImageFile.name.replace(/\.[^.]+$/, '.jpg'),
					folder: 'avatars',
					blob: avatarBlob
				});
			}

			const userdata = { firstname, lastname, username, bio };
			if (avatar) userdata.avatar = avatar;
			const data = await fetchWithTimeout('/api/user/update', {
				method: 'POST',
				headers: await this.app.authHeaders(),
				body: JSON.stringify({ userdata })
			});

			this.app.data.userdata = data.user || data;
			this.app.storage.set(this.app.data);
			this.profileImageObjectUrl && URL.revokeObjectURL(this.profileImageObjectUrl);
			this.profileImageObjectUrl = null;
			this.profileImageFile = null;
			this.settingsModal.close();
			Notice('Profile updated.', 'success');
			this.reload(true);
		} catch (error) {
			this.settingsError.removeClass('!hidden').text(await handleError(error));
		} finally {
			saveButton.disabled = false;
			saveButton.textContent = original;
		}
	}

	openNotifications() {
		const settings = this.app.data.userdata?.notifications || {};
		const push = D('input', null, 'accent-violet-500', { type: 'checkbox', checked: settings.push === true || (('Notification' in window) && Notification.permission === 'granted') });
		const email = D('input', null, 'accent-violet-500', { type: 'checkbox', checked: settings.email !== false });
		const error = D('p', null, '!hidden text-xs text-red-300');
		const row = (label, hint, control) => D('div', [D('div', [D('p', label, 'text-sm font-medium text-gray-200'), D('p', hint, 'mt-1 text-[11px] text-gray-500')], 'flex-1'), control], 'flex items-center gap-4 rounded-xl border border-border/20 bg-black/20 p-3');
		let modal;
		const save = Button('Save preferences').addClass('w-full').click(async () => {
			if (push[0].checked) {
				if (!('Notification' in window)) {
					push[0].checked = false;
					Notice('Browser push notifications are not supported.', 'warn');
				} else if (Notification.permission === 'default') {
					const permission = await Notification.requestPermission();
					push[0].checked = permission === 'granted';
					if (permission !== 'granted') Notice('Push notification permission was not granted.', 'warn');
				} else if (Notification.permission === 'denied') {
					push[0].checked = false;
					Notice('Push notifications are blocked in browser settings.', 'warn');
				}
			}
			save.addClass('opacity-50 pointer-events-none');
			try {
				const notifications = { push: push[0].checked, email: email[0].checked };
				const data = await fetchWithTimeout('/api/user/update', { method: 'POST', headers: await this.app.authHeaders(), body: JSON.stringify({ userdata: { notifications } }) });
				this.app.data.userdata = data.user || data;
				this.app.storage.set(this.app.data);
				modal.close();
				Notice('Notification preferences saved.', 'success');
			} catch (err) {
				error.removeClass('!hidden').text(await handleError(err));
			} finally {
				save.removeClass('opacity-50', 'pointer-events-none');
			}
		});
		modal = new Modal(this.app, { header: 'Notifications', content: { html: D('div', [row('Browser push notifications', 'Receive alerts from this browser.', push), row('Email notifications', 'Receive account and marketplace updates by email.', email), error, save], 'space-y-3') } });
	}

	openSecurity() {
		const user = this.app.data.userdata || {};
		const security = user.security || {};
		const inputClass = 'h-10 w-full rounded-lg border border-border/20 bg-black/40 px-3 text-sm text-white outline-none placeholder:text-gray-500 focus:border-border/60';
		const field = (label, control) => D('label', [D('span', label, 'mb-1.5 block text-xs font-medium text-gray-300'), control], 'block');
		const pin = D('input', null, inputClass, { type: 'password', inputmode: 'numeric', maxlength: 6, placeholder: security.paymentPinSet ? 'Enter new 4–6 digit PIN' : 'Create a 4–6 digit PIN', autocomplete: 'off' });
		const pinConfirm = D('input', null, inputClass, { type: 'password', inputmode: 'numeric', maxlength: 6, placeholder: 'Confirm PIN', autocomplete: 'off' });
		const currentPassword = D('input', null, inputClass, { type: 'password', placeholder: 'Current password', autocomplete: 'current-password' });
		const newPassword = D('input', null, inputClass, { type: 'password', placeholder: 'New password', autocomplete: 'new-password' });
		const confirmPassword = D('input', null, inputClass, { type: 'password', placeholder: 'Confirm password', autocomplete: 'new-password' });
		const twoFactor = D('input', null, 'accent-violet-500', { type: 'checkbox', checked: security.twoFactorEnabled === true });
		const securityEmail = D('input', null, 'accent-violet-500', { type: 'checkbox', checked: security.emailNotifications !== false });
		const error = D('p', null, '!hidden text-xs text-red-300');
		const toggleRow = (label, hint, control) => D('div', [D('div', [D('p', label, 'text-sm font-medium text-gray-200'), D('p', hint, 'mt-1 text-[11px] text-gray-500')], 'flex-1'), control], 'flex items-center gap-4 rounded-xl border border-border/20 bg-black/20 p-3');
		let modal;
		const save = Button(security.paymentPinSet ? 'Update security settings' : 'Save security settings').addClass('w-full').click(async () => {
			const pinValue = pin.val().trim();
			if (pinValue && (!/^\d{4,6}$/.test(pinValue) || pinValue !== pinConfirm.val().trim())) {
				error.removeClass('!hidden').text('PIN must contain 4–6 digits and both PIN fields must match.');
				return;
			}
			if (newPassword.val() || confirmPassword.val() || currentPassword.val()) {
				if (!currentPassword.val() || newPassword.val().length < 8 || newPassword.val() !== confirmPassword.val()) {
					error.removeClass('!hidden').text('Enter your current password and matching new passwords of at least 8 characters.');
					return;
				}
			}
			save.addClass('opacity-50 pointer-events-none');
			error.addClass('!hidden');
			try {
				const securityPayload = { twoFactorEnabled: twoFactor[0].checked, emailNotifications: securityEmail[0].checked, paymentPinSet: !!pinValue || security.paymentPinSet === true };
				if (pinValue) securityPayload.paymentPin = pinValue;
				const data = await fetchWithTimeout('/api/user/update', { method: 'POST', headers: await this.app.authHeaders(), body: JSON.stringify({ userdata: { security: securityPayload } }) });
				if (newPassword.val()) {
					await fetchWithTimeout('/api/user/change-password', { method: 'POST', headers: await this.app.authHeaders(), body: JSON.stringify({ currentPassword: currentPassword.val(), newPassword: newPassword.val() }) });
				}
				this.app.data.userdata = data.user || data;
				this.app.storage.set(this.app.data);
				modal.close();
				Notice('Security settings updated.', 'success');
			} catch (err) {
				error.removeClass('!hidden').text(await handleError(err));
			} finally {
				save.removeClass('opacity-50', 'pointer-events-none');
			}
		});
		modal = new Modal(this.app, { header: 'Security', content: { html: D('div', [
			D('h3', 'Payment PIN', 'text-sm font-semibold text-gray-300'),
			D('div', [field(security.paymentPinSet ? 'New PIN' : 'Create PIN', pin), field('Confirm PIN', pinConfirm)], 'grid grid-cols-2 gap-3'),
			D('h3', 'Change password', 'mt-2 text-sm font-semibold text-gray-300'),
			field('Current password', currentPassword),
			D('div', [field('New password', newPassword), field('Confirm password', confirmPassword)], 'grid grid-cols-2 gap-3'),
			toggleRow('Two-factor authentication', 'Require an extra verification step when signing in.', twoFactor),
			toggleRow('Security email notifications', 'Email me about sign-ins and account security changes.', securityEmail),
			error, save
		], 'space-y-3') } });
	}

	openSupport() {
		const row = (icon, title, hint, action) => D('button', [D('div', icon, 'grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-400/10 text-violet-300'), D('div', [D('p', title, 'text-sm font-semibold text-gray-200'), D('p', hint, 'mt-1 text-[11px] text-gray-500')], 'flex-1 text-left'), SVG.chevronRight('h-4 w-4 text-gray-500')], 'flex w-full items-center gap-3 rounded-xl border border-border/20 bg-black/20 p-3 text-left hover:border-violet-400/30').click(action);
		let modal;
		modal = new Modal(this.app, { header: 'Support', content: { html: D('div', [
			row(SVG.circleQuestion('h-5 w-5'), 'Help Center', 'Browse guides and frequently asked questions.', () => { modal.close(); this.app.navigateTo('/help'); }),
			row(SVG.messageCircle('h-5 w-5'), 'Send feedback', 'Report an issue and attach a screenshot.', () => { modal.close(); this.openFeedback(); }),
			row(SVG.shieldCheck('h-5 w-5'), 'Terms and Privacy Policy', 'Read our Terms and Privacy Policy.', () => this.openLegal()),
			row(SVG.circleQuestion('h-5 w-5'), 'App Info', 'Version, release and platform details.', () => this.openAppInfo())
		], 'space-y-2') } });
	}

	openLegal() {
		let modal;
		modal = new Modal(this.app, { header: 'Terms and Privacy Policy', content: { html: D('p', 'Review Crowlock policies and learn how your account and data are handled.', 'text-sm text-gray-400') }, btns: {
			'Terms': () => { modal.close(); this.app.navigateTo('/terms'); },
			'Privacy Policy': () => { modal.close(); this.app.navigateTo('/privacy-policy'); }
		} });
	}

	openAppInfo() {
		new Modal(this.app, { header: 'App Info', content: { html: D('div', [
			D('div', [D('span', 'App', 'text-gray-500'), D('span', 'Crowlock', 'text-gray-200')], 'flex justify-between border-b border-border/20 py-2'),
			D('div', [D('span', 'Version', 'text-gray-500'), D('span', '1.0.0', 'text-gray-200')], 'flex justify-between border-b border-border/20 py-2'),
			D('div', [D('span', 'Platform', 'text-gray-500'), D('span', navigator.platform || 'Web', 'text-gray-200')], 'flex justify-between border-b border-border/20 py-2'),
			D('p', 'Built for secure marketplace and escrow interactions.', 'pt-2 text-[11px] leading-relaxed text-gray-500')
		]) } });
	}

	openFeedback() {
		const inputClass = 'w-full rounded-lg border border-border/20 bg-black/40 px-3 py-2 text-sm text-white outline-none placeholder:text-gray-500 focus:border-border/60';
		const description = D('textarea', null, `${inputClass} min-h-28 resize-y`, { maxlength: 2000, placeholder: 'Describe the issue, what you expected, and what happened...', rows: 5 });
		const fileInput = D('input', null, '!hidden', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
		const screenshotPreview = D('div', null, '!hidden h-24 w-full overflow-hidden rounded-xl border border-border/20 bg-black/20');
		const error = D('p', null, '!hidden text-xs text-red-300');
		let screenshotFile = null;
		let screenshotUrl = null;
		const addScreenshot = file => {
			if (!file) return;
			if (!file.type.startsWith('image/')) return error.removeClass('!hidden').text('Choose a JPEG, PNG, or WebP screenshot.');
			if (file.size > 10 * 1024 * 1024) return error.removeClass('!hidden').text('Screenshot must be smaller than 10 MB.');
			error.addClass('!hidden');
			if (screenshotUrl) URL.revokeObjectURL(screenshotUrl);
			screenshotUrl = URL.createObjectURL(file);
			screenshotFile = file;
			screenshotPreview.removeClass('!hidden').removeChildren().append(D('img', null, 'h-full w-full object-contain', { src: screenshotUrl, alt: 'Feedback screenshot' }));
		};
		fileInput.on('change', () => { addScreenshot(fileInput[0].files[0]); fileInput.val(''); });
		const dropzone = D('button', [SVG.upload('h-5 w-5 text-violet-300'), D('span', 'Add screenshot', 'text-sm text-gray-300'), D('span', 'PNG, JPEG or WebP · up to 10 MB', 'text-[10px] text-gray-500')], 'flex w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-violet-400/40 py-5').click(() => fileInput[0].click());
		dropzone.dragover(event => { event.preventDefault(); dropzone.addClass('border-violet-300'); });
		dropzone.dragleave(() => dropzone.removeClass('border-violet-300'));
		dropzone.drop(event => { event.preventDefault(); dropzone.removeClass('border-violet-300'); addScreenshot(event.dataTransfer.files[0]); });
		let modal;
		const submit = Button([SVG.send('h-4 w-4'), 'Send feedback']).addClass('w-full').click(async () => {
			const content = description.val().trim();
			if (!content) return error.removeClass('!hidden').text('Describe the issue before sending feedback.');
			submit.addClass('opacity-50 pointer-events-none');
			error.addClass('!hidden');
			try {
				let screenshot;
				if (screenshotFile) screenshot = await uploadFile({ filename: screenshotFile.name, folder: 'feedback', blob: screenshotFile });
				await fetchWithTimeout('/api/support/feedback', { method: 'POST', headers: await this.app.authHeaders(), body: JSON.stringify({ content, screenshot }) });
				if (screenshotUrl) URL.revokeObjectURL(screenshotUrl);
				modal.close();
				Notice('Feedback sent. Thank you.', 'success');
			} catch (err) {
				error.removeClass('!hidden').text(await handleError(err));
			} finally {
				submit.removeClass('opacity-50', 'pointer-events-none');
			}
		});
		modal = new Modal(this.app, { header: 'Send feedback', content: { html: D('div', [
			fileInput,
			D('label', [D('span', 'What happened?', 'mb-1.5 block text-xs font-medium text-gray-300'), description], 'block'),
			dropzone, screenshotPreview, error, submit
		], 'space-y-3') } });
	}
}
