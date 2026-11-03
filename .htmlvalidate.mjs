// HTML validation rules (html-validate). Two deliberate exceptions:
// - no-inline-style: cards set per-recipe CSS custom properties (style-pad position, time colours) in style attributes.
// - form-dup-name: checkbox groups (tags in the editor) share a name by design.
export default {
  extends: ['html-validate:recommended'],
  rules: {
    'no-inline-style': 'off',
    'form-dup-name': ['error', { shared: ['radio', 'checkbox'] }],
  },
};
