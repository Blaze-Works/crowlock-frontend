import { D, SVG, Button, Notice, wait, fetchWithTimeout, handleError } from '../utils.js';
import Screen from './ui/Screen.js';

const money = value => `₦${Number(value || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default class HomeScreen extends Screen {
	constructor(app) {
		super(app, 'Home');
		this.balanceVisible = false;
		this.loaded = false;

		this.actions = [
			{ icon: SVG.add, label: 'Create Escrow', color: 'from-violet-600 to-purple-600', fn: () => this.app.createEscrow() },
			{ icon: SVG.arrowDownLeft, label: 'Fund', color: 'from-green-600 to-emerald-600', fn: () => this.app.web3Impl.fundWallet() },
			{ icon: SVG.arrowUpRight, label: 'Withdraw', color: 'from-red-600 to-rose-600', fn: () => this.app.web3Impl.withdraw() },
			{ icon: SVG.clock, label: 'My Transactions', color: 'from-blue-600 to-cyan-600', fn: () => this.app.navigateTo('/transactions') }
		];
	}

	init() {
		super.init();

		if (!this.app.data.userdata) {
			this.app.navigateTo('/welcome', true);
			return;
		}

		this.l = new EQuery.svg();
        this.l.setViewBox(0, 0, 24, 24).addClass('relative size-8 z-10 mx-auto').attr({ fill: 'none', stroke: '#8b5cf6', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        this.l.append(this.l.svgElement('def').append(this.l.svgElement('linearGradient').attr({ id: 'gradient', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }).append(this.l.svgElement('stop').attr({ offset: '0%', 'stop-color': '#8b5cf6' }), this.l.svgElement('stop').attr({ offset: '100%', 'stop-color': '#c084fc' }))));
        this.l.rect(3, 11, 18, 11, 'none', { rx: 2, ry: 2 }).path('M7 11V7a5 5 0 0 1 10 0v4', 'none').path('M12 2 L14 5 L12 8', 'none', { 'stroke-width': 1.5 }).path('M12 2 L10 5 L12 8', 'none', { 'stroke-width': 1.5 });

		this.reloadCount = 0;
		this.hideBalanceBtn = D('button', null, 'text-white hover:text-primary-secondary');

		this.header.prepend(D('div', [
			D('div', [
				this.l.domElement,
				D('span', 'Crowlock', 'text-2xl bg-gradient-to-r from-violet-400 to-purple-400 bg-clip-text text-transparent')
			], 'flex items-center gap-2.5')
		], 'flex items-center justify-between'));

		this.container.addClass('space-y-6');

		this.balanceSkeleton = D('div', [
			D('div', null, 'absolute top-0 right-0 w-40 h-40 bg-gray-800 rounded-full blur-3xl'),
			D('div', null, 'absolute bottom-0 left-0 w-32 h-32 bg-gray-800 rounded-full blur-2xl'),
			D('div', [
				D('div', D('div', null, 'w-20 h-5 bg-gray-800 rounded'), 'mb-4'),
				D('div', D('div', null, 'w-32 h-8 bg-gray-800 rounded'), 'mb-1'),
				D('div', D('div', null, 'w-24 h-4 bg-gray-800 rounded'), '')
			], 'relative z-10 p-6'),
			D('div', [
				D('div', D('div', null, 'w-40 h-4 bg-gray-800 rounded'), ''),
				D('div', D('div', null, 'w-6 h-6 bg-gray-800 rounded'), '')
			], 'mt-6 flex items-center gap-2 p-3 bg-gray-800 rounded-xl')
		], 'relative mb-6 p-6 bg-gray-800 rounded-2xl overflow-hidden animate-pulse');

		this.actionsSkeleton = D('div', Array.from({ length: 4 }).map(() =>
			D('div', [
				D('div', D('div', null, 'w-6 h-6 bg-gray-800 rounded'), 'mb-2'),
				D('div', D('div', null, 'w-12 h-3 bg-gray-800 rounded'), '')
			], 'flex flex-col items-center gap-2 p-4 bg-gray-800 rounded-xl')
		), 'grid grid-cols-4 gap-3 mb-6 animate-pulse');

		this.assetsSkeleton = D('div', [
			D('div', D('div', null, 'w-16 h-5 bg-gray-800 rounded'), 'mb-3'),
			D('div', Array.from({ length: 3 }).map(() =>
				D('div', [
					D('div', D('div', null, 'w-10 h-10 bg-gray-800 rounded-full'), ''),
					D('div', [
						D('div', [
							D('div', D('div', null, 'w-20 h-4 bg-gray-800 rounded'), 'mb-1'),
							D('div', D('div', null, 'w-16 h-4 bg-gray-800 rounded'), '')
						], 'flex items-center justify-between mb-1'),
						D('div', [
							D('div', D('div', null, 'w-12 h-3 bg-gray-800 rounded'), ''),
							D('div', [
								D('div', D('div', null, 'w-16 h-3 bg-gray-800 rounded'), ''),
								D('div', D('div', null, 'w-10 h-3 bg-gray-800 rounded'), '')
							], 'flex items-center gap-2')
						], 'flex items-center justify-between')
					], 'flex-1')
				], 'flex items-center gap-3 p-4 bg-gray-800 rounded-xl')
			), 'space-y-2')
		], 'mb-6 animate-pulse');

		this.transactionsSkeleton = D('div', [
			D('div', D('div', null, 'w-32 h-5 bg-gray-800 rounded'), 'mb-3'),
			D('div', Array.from({ length: 3 }).map(() =>
				D('div', [
					D('div', D('div', null, 'w-10 h-10 bg-gray-800 rounded-full'), ''),
					D('div', [
						D('div', [
							D('div', D('div', null, 'w-16 h-4 bg-gray-800 rounded'), 'mb-1'),
							D('div', D('div', null, 'w-20 h-4 bg-gray-800 rounded'), '')
						], 'flex items-center justify-between mb-1'),
						D('div', [
							D('div', D('div', null, 'w-24 h-3 bg-gray-800 rounded'), ''),
							D('div', [
								D('div', D('div', null, 'w-12 h-3 bg-gray-800 rounded'), ''),
								D('div', D('div', null, 'w-8 h-3 bg-gray-800 rounded'), '')
							], 'flex items-center gap-2')
						], 'flex items-center justify-between')
					], 'flex-1')
				], 'flex items-center gap-3 p-4 bg-gray-800 rounded-xl')
			), 'space-y-2')
		], 'animate-pulse');

		this.failed = this.createEmptyState('Failed to load Wallet', 'How about another go?', 'wallet', Button([SVG.reload('size-4'), 'Try again']).click(() => this.reload(true)));
		this.invalid = this.createEmptyState('No linked wallet', 'We couldn\'t find any wallet linked to your account', 'wallet', Button([SVG.add('size-4'), 'Link a wallet']).click(() => this.app.web3Impl.appkit.open()/* this.openLinkWallet() */));
		this.app.display.mainContent.append(this.header, this.container);
		this.reload();
	}

	async reload(force = false) {
		if (!this.opened) return;
		if (!force && this.loaded)
			{ this.buildContent();return; }
		if (force) this.reloadCount = 0;
		if (this.reloadCount >= 10) {
			this.container.removeChildren().append(this.failed);
			this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'linear' });
			return;
		}
		/* if (!!this.app.data.userdata && !this.app.data.userdata?.walletAddress) {
			this.container.removeChildren().append(this.invalid);
			this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'linear' });
			return;
		} */

		// this.app.data.userdata && this.app.data.userdata.walletAddress !== this.app.impl.appkit.getAddress() && this.app.web3Impl.appkit.open();

		this.failed.remove();
		this.invalid.remove();
		this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'off' });
		this.container.removeChildren().append(this.balanceSkeleton, this.actionsSkeleton, this.assetsSkeleton, this.transactionsSkeleton);

		if (!this.app.ready) {
			await wait(1000);
			this.reloadCount++;
			this.reload();
			return;
		}

		try {
			const data = await fetchWithTimeout('/api/wallet/mock', {
				method: 'GET',
				headers: await this.app.authHeaders()
			});

			this.app.data.wallet = this.app.data.wallet || {};
			this.app.data.wallet.address = data.address;
			this.app.data.wallet.balance = data.balance || {};
			this.assets = data.assets || [];
			this.transactions = data.transactions || [];
			this.loaded = true;

			this.balanceSkeleton.remove();
			this.actionsSkeleton.remove();
			this.assetsSkeleton.remove();
			this.transactionsSkeleton.remove();
		} catch (err) {console.log(err)
			Notice(await handleError(err), 'error');
			if (err.status == 500) {
				this.container.removeChildren().append(this.failed);
				this.app.display.container.find('[data-gradient-overlay]').attr({ 'data-gradient-overlay': 'linear' });
				return;
			}
			await wait(2000);
			this.reloadCount++;
			this.reload();
			return;
		}
		this.buildContent();
	}

	buildContent() {
		const cardVec = new EQuery.svg().setViewBox(0, 0, 340, 168).addClass('pointer-events-none absolute inset-0 h-full w-full').attr({ preserveAspectRatio: 'none', 'aria-hidden': 'true' });
		cardVec.rect(0, 0, 340, 168, 'none')
			.path('M168 0c28 18 22 62 58 78 28 12 62 6 114-28v118H150c28-36 8-92 18-168z', 'var(--color-purple-600)', { opacity: 0.9 })
			.path('M210 8c36 8 28 70 78 92 18 8 36 6 52-4v72H196c18-28 6-96 14-160z', 'var(--color-violet-700)', { opacity: 0.45 })
			.path('M248-10c18 36 6 74 36 98 22 18 42 16 56 4V-10H248z', 'var(--color-purple-400)', { opacity: 0.35 });

		this.copyBtn = D('button', SVG.copy('size-4'), 'text-white hover:bg-white/20 z-10').click(async () => { try { await navigator.clipboard.writeText(this.app.address); Notice('Copied to clipboard'); } catch (e) { Notice('Failed to copy to clipboard', 'error'); } });
		this.walletAddress = D('div', [
			D('code', this.app.data.wallet.address, 'flex-1 text-xs text-white/90 truncate'), this.copyBtn
		], 'mt-6 flex items-center gap-2 p-3 bg-white/10 backdrop-blur-sm rounded-xl');

		this.balanceCard = D('section', [
			cardVec.domElement,
			D('div', null, 'absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-3xl1'),
			// D('div', null, 'absolute bottom-0 left-0 w-32 h-32 bg-black/10 rounded-full blur-2xl'),
			D('div', null, 'absolute -right-16 -top-10 h-56 w-56 rounded-full bg-white/10 pointer-events-none blur-3xl'),

			D('div', [
				D('div', [
					D('p', ['Avaliable Balance', this.hideBalanceBtn], 'flex items-center gap-1.5 text-sm text-paper/80'),
					D('p', money(this.app.data.wallet.balance), 'mt-1.5 text-4xl font-semibold tracking-tight tabular-nums'),
					D('p', [SVG.trendingUp('size-3.5 text-secondary-foreground'), '+12.5% this month'], 'mt-2 flex items-center gap-1 text-sm text-white')
				]),
				D('span', SVG.arrowRight('size-8'), 'mt-4 grid size-16 shrink-0 place-items-center rounded-2xl bg-foreground text-primary')
			], 'relative flex items-start justify-between gap-3 z-10'), this.walletAddress
		], 'relative mb-6 px-5 pt-4 pb-3.5 bg-gradient-to-br from-violet-900 via-purple-600 to-violet-700 rounded-2xl shadow-2xl shadow-violet-500/30 overflow-hidden animate-[enter_.4s_ease_.1s]')
		this.quickActions = D('div', this.actions.map((action, index) => D('button', [
				action.icon('size-6 text-white'),
				D('span', action.label, 'text-xs text-white')
			], `flex flex-col items-center gap-2 p-4 bg-gradient-to-br ${action.color} rounded-xl shadow-lg hover:scale-105 transition-transform animate-[enter_.4s_ease_${.3 + index * .05}s`, { type: 'button' }).click(async () => await action.fn())
		), 'grid grid-cols-4 gap-3 mb-6 animate-slideUp delay-[.2s]');

		this.asset = D('section', [
			D('div', D('h2', 'Your Accounts', 'text-white font-bold mb-3'), 'flex items-center justify-between'),
			D('div', this.assets.map(asset => D('button', [
					D('span', SVG[asset.icon]('size-5'), 'grid size-10 shrink-0 place-items-center rounded-full text-white bg-primary-foreground'),
					D('span', asset.name, 'min-w-0 flex-1 text-sm font-medium'),
					D('span', money(asset.balance), 'text-sm font-medium tabular-nums'),
					SVG.chevronRight('size-4 text-muted-foreground')
				], 'flex items-center gap-3 w-full p-3.5 text-left'))
			, 'divide-y divide-primary/20 rounded-2xl border border-border/20 bg-background overflow-hidden space-y-2')
		], 'mb-6 animate-fadeIn delay-[.3s]');

		this.recentTransactions = D('div', [
			D('div', [D('h2', 'Recent Transactions', 'text-white font-bold mb-3'), D('a', ['See more', SVG.chevronRight('size-4')], 'flex items-center gap-0.5 text-sm font-medium text-primary-foreground', { 'data-navigation': '/transaction', href: '/transaction', 'data-no-hyperlink': '' })], 'mt-6 flex items-center justify-between'),
			D('div', this.transactions.map(tx =>
				D('div', [
					D('div', [
						(tx.type === 'receive' ? SVG.arrowDownLeft('w-5 h-5 text-green-400') : tx.type === 'send' ? SVG.arrowUpRight('w-5 h-5 text-red-400') : SVG.shield('w-5 h-5 text-violet-400'))
					], `w-10 h-10 rounded-full flex items-center justify-center ${tx.type === 'receive' ? 'bg-green-600/20' : tx.type === 'send' ? 'bg-red-600/20' : 'bg-primary/20'}`),
					D('div', [
						D('div', [
							D('span', tx.type, 'text-white text-sm capitalize'),
							D('span', `${tx.type === 'receive' ? '+' : '-'}${money(tx.amount)}`, `text-white ${tx.type === 'receive' ? 'text-green-400' : tx.type === 'send' ? 'text-red-400' : 'text-violet-400'}`)
						], 'flex items-center justify-between mb-1'),
						D('div', [
							D('span', tx.from ? `From ${tx.from}` : tx.to ? `To ${tx.to}` : '', 'text-xs text-gray-500'),
							D('div', [
								D('span', tx.date, 'text-xs text-gray-500'),
								SVG.badgeCheck(`text-xs ${tx.status === 'completed' ? 'bg-green-600/20 text-green-400 border-green-600/30' :
									tx.status === 'escrow' ? 'bg-primary/20 text-violet-400 border-violet-600/30' :
										'bg-yellow-600/20 text-yellow-400 border-yellow-600/30'
									}`)
							], 'flex items-center gap-2')
						], 'flex items-center justify-between')
					], 'flex-1')
				], 'flex items-center gap-3 p-4 bg-background rounded-xl border border-border/20').click(() => this.app.navigateTo(`/transaction/${tx.id}`))
			), 'divide-y divide-primary/20 rounded-2xl border border-border bg-background overflow-hidden space-y-2')
		], 'animate-fadeIn delay-[.4s]');

		this.container.removeChildren().append(this.balanceCard, this.quickActions, this.asset, this.recentTransactions);

		this.hideBalanceBtn.click(() => {
			this.balanceVisible = !this.balanceVisible;
			this.update();
		});

		this.update();
	}

	update() {
		this.hideBalanceBtn.removeChildren().append((this.balanceVisible ? SVG.eyeoff : SVG.eye)('w-5 h-5'));
	}
}
