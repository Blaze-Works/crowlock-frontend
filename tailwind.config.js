/** @type# {import('tailwindcss').Config} */
module.exports = {
	'content': ['./src/**/*.{html,js}'],
	'darkMode': 'class',
	'theme': {
		'extend': {
			'transitionTimingFunction': {
				'spring-snappy': 'linear(0, 0.402, 0.733, 0.958, 1.08, 1.124, 1.112, 1.072, 1.028, 0.996, 0.978, 0.973, 0.978, 0.987, 0.996, 1, 1)'
			},
			'keyframes': {
				'fadeIn': { '0%': { 'opacity': 0 }, '100%': { 'opacity': 1 } },
				'fadeOut': { '0%': { 'opacity': 1 }, '100%': { 'opacity': 0 } },
				'fadeUp': { '0%': { 'opacity': 0, 'transform': 'translateY(20px)' }, '100%': { 'opacity': 1, 'transform': 'none' } },
				'orbPulse': { '0%': {}, '100%': { 'transform': 'scale(1)', 'opacity': .3 }, '50%': { 'transform': 'scale(1.25)', 'opacity': .5 } },
				'rotateY': { '0%': { 'transform': 'rotateY(0deg)' }, '100%': { 'transform': 'rotateY(360deg)' } },
				'glowPulse': { '0%': {}, '100%': { 'opacity': .5, 'transform': 'scale(1)' }, '50%': { 'opacity': .8, 'transform': 'scale(1.2)' } },
				'rotateIn': { 'from': { 'transform': 'rotate(-180deg) scale(0)' } },
				'floatUp': { '0%': {}, '100%': { 'transform': 'translateY(0)', 'opacity': .3 }, '50%': { 'transform': 'translateY(-10px)', 'opacity': 1 } },
				'enter': { 'from': { 'opacity': 0, 'transform': 'translate3d(0, 0, 0) scale(0.95) rotate(0)' } },
				'exit': { 'to': { 'opacity': 0, 'transform': 'translate3d(0, 0, 0) scale(0.95) rotate(0)' } },
				'open': { 'from': { 'opacity': 0, 'height': 0 }, 'to': { 'opacity': 1, 'height': 'auto' } },
				'close': { 'from': { 'opacity': 1, 'height': 'auto' }, 'to': { 'opacity': 0, 'height': 0 } },
				'toLeft': { 'to': { 'opacity': 0, 'transform': 'translate(-20px)' } },
				'toRight': { 'to': { 'opacity': 0, 'transform': 'translate(20px)' } },
				'toDown': { 'to': { 'opacity': 0, 'transform': 'translateY(20px)' } },
				'toUp': { 'to': { 'opacity': 0, 'transform': 'translateY(-20px)' } },
				'slideLeft': { 'from': { 'opacity': 0, 'transform': 'translate(20px)' } },
				'slideRight': { 'from': { 'opacity': 0, 'transform': 'translate(-20px)' } },
				'slideDown': { 'from': { 'opacity': 0, 'transform': 'translateY(-20px)' } },
				'slideUp': { 'from': { 'opacity': 0, 'transform': 'translateY(20px)' } }
			},
			'animation': {
				'in': 'enter .15s ease',
				'out': 'exit .15s ease',
				'open': 'open .4s ease',
				'close': 'close .4s ease',
				'fadeIn': 'fadeIn .4s ease',
				'fadeOut': 'fadeOut .4s ease',
				'rotateIn': 'rotateIn .8s linear(0, 0.0008 0.4%, 0.0073 1.19%, 0.0278 2.38%, 0.0719, 0.131 5.55%, 0.2583 8.32%, 0.6392 15.85%, 0.7609 18.62%, 0.8503, 0.9245, 0.9837, 1.0285 28.13%, 1.0644 30.9%, 1.078 32.49%, 1.0889, 1.094, 1.0945 38.43%, 1.0903 40.81%, 1.0808 43.58%, 1.036 53.09%, 1.0183 57.45%, 1.0061 61.41%, 0.9973 65.77%, 0.9924 70.53%, 0.991 76.07%, 0.9996 99.85%)',
				'toLeft': 'toLeft .4s ease',
				'toRight': 'toRight .4s ease',
				'toDown': 'toDown .4s ease',
				'toUp': 'toUp .4s ease',
				'slideLeft': 'slideLeft .4s ease',
				'slideRight': 'slideRight .4s ease',
				'slideDown': 'slideDown .4s ease',
				'slideUp': 'slideUp .4s ease'
			}
		}
	}
};
