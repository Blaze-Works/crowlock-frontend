// src/htmlRes.js

const fs = require('fs');

function fromPath(url) {
	let title;
	const parts = url.split('/');

	switch (parts[1]) {
		case 'home':
			title = `Home | `;
			break;

		case 'transactions':
			title = 'Transaction | ';
			break;

		case 'chat':
			title = 'Chat | ';
			break;

		case 'profile':
			title = 'Profile | ';
			break;
	}
	return title;
}

module.exports = async function (req, res, next) {
	const title = fromPath(req.url);
	const def = {
		title: `${title || ''}Crowlock`,
		url: 'https://crowlock.vercel.app',
		des: 'Trade with confidence.'
	};

	const entryFile = process.env.NODE_ENV === 'production' || !!Number(process.env.USE_VERCEL) ? `/${JSON.parse(fs.readFileSync('./dist/.vite/manifest.json', 'utf8'))['public/js/app.js'].file}` : '/js/app.js';
	const env = !!Number(process.env.USE_VERCEL) ? 'production' : process.env.NODE_ENV

	const response = ({ title, image, url, des }) => `<!DOCTYPE html>
<html class="dark" lang="en-gb" data-theme="dark">
	<head>
		<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover" />
		<meta name="referrer" content="strict-origin-when-cross-origin" />
		<title>${title}</title>
		<meta name="description" content="${des}" />
		<meta property="og:title" content="${title}" />
		<meta property="og:type" content="website" />
		<meta property="og:url" content="${url}" />
		<meta property="og:description" content="${des}" />
		<meta name="og:image" content="https://crowlock.vercel.app/icons/icon512x512.png" />
		<meta name="twitter:card" contemt="summary" />
		<meta name="twitter:title" contemt="Crowlock: trading with confidence" />
		<meta name="twitter:description" content="Crowlock protects buyers and sellers by securly holding funds until both patires fulfill their agreement." />
		<meta name="robots" content="index, follow" />
		<meta property="envType" content="${env}" />
		<link rel="icon" type="image/svg" href="/icons/icon512x512.png" />
		<link rel="preconnect" href="https://fonts.googleapis.com" />
		<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
		<link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=Urbanist:ital,wght@0,100..900;1,100..900&display=swap" rel="stylesheet" />
		<link href="/css/output.css" rel="stylesheet" />
		<script src="https://accounts.google.com/gsi/client" async defer></script>
		<script type="module" src="${entryFile}"></script>
		<link rel="manifest" href="/manifest.json" />
		<meta name="theme-color" content="9234EB" media="(prefers-color-scheme: dark)" />
		<script type="application/ld+json">
{
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Crowlock",
    "url": "https://crowlock.vercel.app/",
    "description": "Crowlock protects buyers and sellers by securly holding funds until poth parties agreement are fulfilled.",
    "applicationCategory": "FinTechApplication",
    "operatingSystem": "Any device",
    "inLanguage": "en"
}
		</script>
	</head>
	<body>
		<noscript>
			<main style="max-width:36rem;margin:3rem auto;padding:0 1rem;font-family:system-ui,sans-serif;line-height:1.6;">
				<h1>Crowlock</h1>
				<p>Crowlock protects buyers and sellers by securly holding funds until both parties fulfill their agreement..</p>
				<p>Crowlock needs JavaScript to run. Please turn it on in your browser, and then reload this page.</p>
			</main>
		</noscript>
		<div id="root"></div>
	</body>
</html>`;

	res.send(response(def));
};
