// Cache keys live with the hooks, so apis/ never imports the data-fetching library.
export const healthKeys = {
  all: ['health'] as const,
};
