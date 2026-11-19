// Catppuccin (https://catppuccin.com, MIT): Latte for light mode, Mocha for dark mode.
// Surfaces go from the page (darkest) to menus (lightest), as makeColors expects.
export const CATPPUCCIN = {
  label: 'Catppuccin',
  light: {
    gray: {
      anchors: {
        'surface-0': '#dce0e8', // crust
        'surface-1': '#e6e9ef', // mantle
        'surface-2': '#eff1f5', // base
        'surface-3': '#eff1f5',
        'text-primary': '#4c4f69', // text
        'text-secondary': '#5c5f77', // subtext1
        'text-muted': '#6c6f85', // subtext0
      },
    },
    roles: { accent: '#8839ef', danger: '#d20f39', success: '#40a02b', warning: '#df8e1d', pro: '#1e66f5' },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#1e1e2e', // base
        'surface-1': '#232334',
        'surface-2': '#2a2b3c',
        'surface-3': '#313244', // surface0
        'text-primary': '#cdd6f4', // text
        'text-secondary': '#bac2de', // subtext1
        'text-muted': '#a6adc8', // subtext0
      },
    },
    roles: { accent: '#cba6f7', danger: '#f38ba8', success: '#a6e3a1', warning: '#f9e2af', pro: '#89b4fa' },
  },
}
