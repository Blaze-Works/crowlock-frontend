import { D, SVG, lineBreak, Button } from '../utils.js';
import Screen from './ui/Screen.js';

function flashcards(l, i) {
	const content = D('p', l.content, 'text-muted text-base leading-relaxed px-6 pb-6 -mt-1');
	const btn = D('button', [
		D('span', l.q, 'text-gray-300 font-semibold text-base'),
		D('span', SVG.add('size-5'), 'size-8 grid shrink-0 place-items-center bg-muted-foreground text-foreground')
	], 'w-full flex items-center justify-between gap-4 text-left px-6 py-5 cursor-pointer', { 'aria-expanded': 'false' });
	btn.click(() => {
		const ex = Boolean(btn.getAttr('aria-exapanded'));
		btn.attr({ 'aria-expanded': String(!ex) });
		if (ex) btn.after(content);
		else content.remove();
	});
	const elt = D('div', btn, 'bg-background border border-border rounded-3xl overflow-hidden');
	!i && btn[0].click();
}

const questions = [];

const footerLinks = [
	{ n: 'Product', l: [{ t: 'How it works', h: '#how-it-works' }, { t: '', h: '' }, { t: 'Marketplace', h: '#marketplace' }] },
	{ n: 'Company', l: [{ t: 'Status', h: '#' }, { t: 'Contact', h: '#' }] },
	{ n: 'Legal',   l: [{ t: 'Terms', h: '/terms' }, { t: 'Privacy', h: '/privacy' }] }
];

export default class Welcome extends Screen {
	constructor(app) {
		super(app, 'Welcome');
		this.size = 2;
	}

	init () {
		super.init();

		if (this.app.data.userdata) {
			this.app.navigateTo('/home', true);
			return;
		}
		
		this.app.navigation.hide();
		this.app.display.nodePos[3].remove();
		this.app.display.addBtn.remove();

		const logo = new EQuery.svg();
		logo.setSize(24, 24).setViewBox(0, 0, 24, 24).addClass('relative z-10').attr({ fill: 'none', stroke: '#8b5cf6', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
		logo.append(logo.svgElement('defs').append(logo.svgElement('linearGradient').attr({ id: 'gradient', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }).append(logo.svgElement('stop').attr({ offset: '0%', 'stop-color': '#8b5cf6' }), logo.svgElement('stop').attr({ offset: '100%', 'stop-color': '#c084fc' }))));
		logo.rect(3, 11, 18, 11, 'none', { rx: 2, ry: 2 })
			.path('M7 11V7a5 5 0 0 1 10 0v4', 'none')
			.path('M12 2 L14 5 L12 8', 'none', { 'stroke-width': 1.5 })
			.path('M12 2 L10 5 L12 8', 'none', { 'stroke-width': 1.5 });

		const line = new EQuery.svg();
		line.setSize(290, 24).setViewBox(0, 0, 290, 24).attr({ fill: 'none' });
		line.path('M1.93335 9.54008C49.4589 4.92059 173.025 -2.39951 287.087 5.27594C287.087 5.27594 47.7244 10.6063 13.3811 21.2666', 'none', { 'stroke': 'var(--color-primary-foreground)',  'stroke-opacity': '0.3', 'stroke-width': '3.86667', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });

		const footerVec = new EQuery.svg();
		footerVec.setSize(1280, 96).setViewBox(0, 0, 1280, 96).addClass('pointer-events-none');
		footerVec.rect(0, 0, 1280, 96, 'url(#footer-base)')
            .path('M168 0c28 18 22 62 58 78 28 12 62 6 114-28v118H150c28-36 8-92 18-168z', 'var(--color-purple-600)', { opacity: 0.9 })
            .path('M210 8c36 8 28 70 78 92 18 8 36 6 52-4v72H196c18-28 6-96 14-160z', 'var(--color-violet-700)', { opacity: 0.45 })
            .path('M248-10c18 36 6 74 36 98 22 18 42 16 56 4V-10H248z', 'var(--color-purple-400)', { opacity: 0.35 })
			.append(footerVec.svgElement('def').append(footerVec.svgElement('linearGradient').attr({ id: 'footer-base', x1: 0, y1: 0, x2: 1, y2: 1 })
				.append(footerVec.svgElement('stop').attr({ offset: '0%', 'stop-color': 'var(--color-background)' }))
				.append(footerVec.svgElement('stop').attr({ offset: '40%', 'stop-color': 'var(--color-violet-800)' }))
				.append(footerVec.svgElement('stop').attr({ offset: '100%', 'stop-color': 'var(--color-background)' })))
			);

		this.shield = new EQuery.svg();
		this.shield.setSize(200, 200).setViewBox(0, 0, 24, 24).addClass('relative');
		this.shield.path('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'var(--color-primary');

		this.header.prepend(D('div', [
			logo.domElement.cloneNode(true),
			D('h1', 'Crowlock', 'text-2xl bg-gradient-to-r from-violet-400 to-purple-400 bg-clip-text text-transparent')
		], 'flex item-center justify-center gap-1'));

		this.container.addClass(`flex flex-col space-y-4${this.app.isStandalone && ' h-screen'}`).removeClass('pb-24').append(
			D('div', D('div', D('div', [
				D('div', [
					D('div', null, 'absolute inset-0 rounded-full border-2 border-transparent border-t-cyan-400 border-r-cyan-400/30 [mask-image:linear-gradient(to_bottom_left,rgba(0,0,0,1)_0%,rgba(0,0,0,1)_40%,rgba(0,0,0,0)_70%)]'),
					D('div', null, 'absolute top-[14.5%] right-[14.5%] h-4 w-4 -translate-y-1/2 translate-x-1/2 rounded-full bg-cyan-400 shadow-[0_0_15px_#22d3ee,0_0_30px_#22d3ee]')
				], 'absolute inset-0 rounded-full animate-[spin_3s_linear_infinite]'),
				this.shield.domElement.cloneNode(true),
				D('div', EQuery(logo.domElement.cloneNode(true)).attr({ stroke: '#fff', height: 90, width: 90 }), 'absolute inset-0 grid place-items-center')
			], 'relative size-50'), 'mx-auto flex justify-center'), 'relative mt-8 w-full'),

			D('div', [
				D('h1', lineBreak('Secure Every Transaction.', 2), 'text-[28px] font-bold leading-tight tracking-tight text-secondary'),
				D('p', 'Crowlock protects buyers and sellers by securely holding funds until both parties fulfill their agreement.', 'mx-auto mt-3 max-w-xs text-[15px] leading-relaxed text-muted')
			], 'mt-3 text-center animate-slide-up'),

			D('div', [{ icon: 'shieldCheck', text: 'Escrow' }, { icon: 'users', text: 'P2P Safe' }, { icon: 'lock', text: 'E2E Encrypted' }].map((i) => D('div', [
				D('div', SVG[i.icon](''), 'grid size-8 place-items-center rounded-full gradient-primary text-white'),
				D('span', i.text, 'text-xs font-medium text-secondary-primary')
			], 'flex flex-col items-center gap-1.5 rounded-2xl bg-background/20 p-3')), 'mt-5 grid w-full grid-cols-3 gap-2'),

			D('div', [
				Button('Create Account').addClass('w-full items-center justify-center font-semibold text-white transition-transform active:scale-[0.98]').attr({ 'data-navigation': '/register' }),
				Button('Login', 'zinc').addClass('w-full items-center justify-center font-semibold text-primary-foreground shadow-soft transition-transform active:scale-[0.98]').attr({ 'data-navigation': '/login' }),
				D('div', D('p', ['By creating an account, you agree to our ', D('a', 'Terms of Service', 'text-primary-foreground text-none', { href: '/terms', 'data-navigation': '/terms' }), ' and ', D('a', 'Privacy Policy', 'text-primary-foreground text-none', { href: '/privacy-policy', 'data-navigation': '/privacy-policy' })], 'text-sm text-center text-muted'), 'flex flex-col gap-3')
			], `mt-auto ${!this.app.isStandalone && 'mb-30 '}w-full space-y-3 pt-8`)
		);

		this.pullTab = D('div', D('div', D('button', SVG.arrowDown('size-8'), 'absolute top-0 left-0 bottom-0 right-0 z-10 flex justify-center items-center w-full h-full -mt-4 cursor-pointer pointer-events-auto', { 'aria-label': 'Scroll down to learn more', type: 'button' }).click(() => {
			const pos = this.pullTab.getBoundingClientRect().top;
			const offsetPosition = pos + window.scrollY + 128;

			window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
		}), 'relative block flex-shrink-0 h-32 w-32 rounded-full bg-background scoop-bottom [--scoop-size:1rem]'), 'flex items-center h-32 -mt-16');

		const contents = [
			D('div', [
				D('section', [
					D('div', [
						D('div', [
							D('h1', ['Trade goods. Protected from Online Fruad. ', D('span', ['No Wahala.', line.addClass('pointer-events-none absolute -bottom-2 left-0 w-full select-none sm:-bottom-3').domElement], 'relative inline-block text-primary-foreground')], 'mb-6 text-[2.5rem] font-semibold leading-[1.02] tracking-tight text-foreground sm:text-4xl lg:text-[4.25rem]'),
							D('p', 'Want to sell products on Online, trade cryptocurrencies directly person-to-person, or invoice clients by milestone? Crowlock will hold that payment in escrow until the work is completed so you don\'t get scammed by a ghost buyer or client.', 'mb-10 max-w-lg text-base leading-relaxed text-muted md:text-lg'),
							D('div', [
								Button(['Get Started', SVG.arrowRight('size-4')]).addClass('gradient-secondary h-12 px-7').attr({ 'data-navigation': '/register' }),,
								Button([SVG.download('size-4'), 'Download the app'], 'zinc').addClass('h-12 px-7')
							], 'flex w-full flex-col gap-3 sm:w-auto sm:flex-row')
						], 'pb-4 lg:pb-24'),
						D('div', [
							D('div', D('img', null, null, { src: '/app-preview.jpg', alt: 'Crowlock App' }), 'absolute inset-x-0 top-0 overflow-hidden rounded-t-[44px] border-[10px] border-b-0 border-[#0b0608] bg-[#0b0608] shadow-[0_40px_80px_-30px_rgba(56,49,79,0.45)]'),
							D('div', null, 'absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent]')
						],'relative mx-auto h-[440px] w-full max-w-[480px] sm:h-[520px] lg:mr-0 lg:h-[600px] lg-max-w-[380px]')
					], 'mx-auto grid items-end gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16')
				], 'overflow-hidden max-w-6xl mx-auto px-6 pt-14 md:px-12 md:pt-20')
			]),

			D('div', [
				D('section', [
					D('div', [
						D('div', [
							D('h2', 'From setting up to trading, in four steps.', 'text-foreground font-semibold tracking-tight text-2xl md:text-4xl leading-tight mb-4'),
							D('p', 'Sign up and get verified, connect with others, grow your account, then start trading.', 'text-muted text-base md:text-lg leading-relaxed max-w-md')
						], 'lg:sticky lg:top-20 lg:self-start'),
						D('ol', [
							{ header: 'Traders get verified', content: 'Details get verified against official sources for legitimacy.' },
							{ header: 'Buyer creates transaction', content: 'Either from a product listing or an agreement via chat. Funds sent are securly held.' },
							{ header: 'Seller delivers', content: 'Seller delivers agreed goods and servives. Both parires yrack prAfter the agreement has been fulfilled funds are released and sent to the seller.' },
							{ header: 'Funds released', content: 'After the agreement has been fulfilled funds are released and sent to the seller.' }].map((l, i) => 
							D('li', [
								D('span', null, 'absolute left-[22px] top-2 bottom-0 w-px bg-muted', { 'aria-hidden': 'true' }),
								D('span', `0${i + 1}`, 'relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border/25 bg-[color-mix(in_srgb,var(--color-violet-900)_20%,var(--color-zinc-950))] text-sm font-semibold tabular-nums text-secondary'),
								D('div', [
									D('h3', l.header, 'text-foreground font-semibold tracking-tight text-xl md:text-2xl leading-snug mb-2'),
									D('p', l.content, 'text-muted text-base leading-relaxed')
								], 'pt-1.5')
							], 'relative flex gap-5 md:gap-6 pb-10 last:pb-0')
						), 'relative')
					], 'max-w-295 mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 lg:gap-20')
				], 'bg-secondary/25 mx-auto px-6 md:px-12 py-20 md:py-28', { id: 'how-it-works' })
			]),

			D('div', [
				D('section', [
					D('div', [
						D('p', [SVG.shieldCheck('size-4'), 'Every transaction is made through Escrows.'], 'inline-flex items-center gap-2 text-sm font-semibold text-primary mb-2'),
						D('div', [
							D('h2', 'Browse the Crowlock Marketplace', 'text-3xl md:text-xl font-bold gradient-primary bg-clip-text'),
							D('p', 'Products from verified sellers. Your money is held in escrow until you confirm delivery.', 'text-muted mt-2 max-w-xl')
						]), Button(['Browse the marketplace', SVG.arrowRight('size-4 ml-1')]).attr({ 'data-navigation': '/market' })
					], 'flex flex-col  gap-4 mb-8'),
				], 'max-w-xl mx-auto px-6 md:px-12 py-24', { id: 'marketplace' })
			]),

			D('div', [
				D('section', [
					D('div', [
						D('div', [
							D('h2', 'What our users ask us.', 'text-secondary font-semibold tracking-tight text-3xl md:text-4xl leading-tight')
						], 'mb-16 flex flex-col items-center text-center'),
						D('div', questions.map(flashcards), 'flex flex-col gap-3')
					], 'max-w-3xl mx-auto')
				], 'max-w-6xl mx-auto px-6 md:px-12 py-24 hidden', { id: 'faqs' })
			]),

			D('div', [
				D('section', [], 'max-w-6xl', { id: 'pricing' })
			]),

			D('div', [
				D('footer', [
					D('div', [
						D('div', [
							D('div', [
								D('div', [logo.domElement.cloneNode(true), D('span', 'Crowlock', 'gradient-primary bg-clip-text text-xl tracking-tight')], 'flex items-center gap-2 mb-4'),
								D('p', 'Securing Every Transaction.', 'text-gray-500 text-xl tracking-tight')
							]),
							D('div', footerLinks.map(u =>
								D('div', [
									D('p', u.n, 'text-gray-300 font-semibold text-sm mb-4'),
									D('ul', u.l.map(l => D('a', l.t, 'text-muted text-[15px] font-medium hover:text-foreground transition-colors duration-300 cursor-pointer', { href: l.h })), 'flex flex-col gap-3')
								]),
							), 'grid grid-cols-2 sm:grid-cols-3 gap-8')
						], 'grid gap-12 lg:grid-cols-[1.5fr_2fr]'),
						D('div', [
							D('p', 'Crowlock is a financial technology platform that protects buyers and sellers from online scams and fruad. Crowlock is not a bank or a financial institution, and does not take deposits or offer banking services in its own name.'),
							D('p', 'Payments and transfers on Crowlock are provided by a third-party microfinance bank licensed by the Central Bank of Nigeria (CBN). Money paid through Crowlock is received and held by that licensed partner bank, and withdrawals are sent through it.'),
							D('p', 'This current preview is a demo not the final product.')
							// D('p', 'Crowlock is registered in Nigeria with the Corporate Affairs Commission (CAC) under RC 12345678.', null, 'text-decoration: stroke')
						], 'mt-16 pt-8 border-t border-border/15 flex max-w-4xl flex-col gap-3 text-[13px] text-muted leading-relaxed'),
						D('div', [
							D('p', '2026 Crowlock . - . Built for Nigerian Traders', 'text-muted text-sm text-center sm:text-left'),
							D('a', 'support@crowlock.app', 'text-gray-500 text-sm font-medium hover:text-muted transition-colors duration-300 cursor-pointer', { href: 'mailto:support@.crowlock.app' })
						], 'mt-8 pt-8 border-t border-border/15 flex flex-col sm:flex-row items-center justify-between gap-2')
					], 'max-w-7xl mx-auto'),
					D('div', footerVec.domElement, 'flex items-center max-w-7xl h-26 mx-auto -mt-2 overflow-hidden')
				], 'bg-muter-foreground border-t border-border/15 px-6 md:px-12 pt-20 pb-10')
			])
		];

		this.moreSection = D('div', [
			this.pullTab,
			D('div', contents, 'min-h-screen w-full'),
			D('div', 'Powered by EQuery', 'absolute grid place-items-center text-muted text-sm font-light w-full h-8 -bottom-8 bg-background')
		], 'relative -top-10 flex flex-col items-center bg-background rounded-t-2xl');
		
		this.app.display.mainContent.append(this.header, this.container).after(!this.app.isStandalone ? this.moreSection : null);
		this.initScrollAnimations(EQuery(contents));

		google.accounts.id.prompt();
	}

	initScrollAnimations(contents) {
		const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };

        const observer = new IntersectionObserver(function (entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) EQuery(entry.target).removeClass('invisible').addClass('animate-slide-up');
            });
        }, observerOptions);

		contents.addClass('invisible');
		contents.each((i, ei) => observer.observe(ei));
	}

	resize() {}

	close() {
		this.moreSection.remove();
		this.app.display.container.prepend(this.app.data.userdata && this.app.display.addBtn).append(this.app.display.nodePos[3]);
		this.app.display.container.find('[data-gradient-overlay]').removeClass('overflow-hidden').attr({ 'data-gradient-overlay': 'off'});
		this.app.navigation.show();
		this.app.display.mainContent.removeChildren().removeClass(`max-w-${this.size}xl`);
	}
}
