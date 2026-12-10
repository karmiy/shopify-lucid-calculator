import tseslint from 'typescript-eslint'

export default tseslint.config({ignores: ['dist/**', '.npm-cache/**', '.wrangler/**']}, tseslint.configs.recommended)
