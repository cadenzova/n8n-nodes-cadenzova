# Publishing n8n-nodes-cadenzova (owner steps)

1. The repo exists at https://github.com/cadenzova/n8n-nodes-cadenzova (created private). Make it public:
   Settings → General → Danger Zone → Change visibility → Public. n8n's verification needs a public repo.
   The source of truth stays in `cadenzova-saas/integrations/n8n-nodes-cadenzova`; copy changes across.
2. `npm login` with the Cadenzova npm account, then from this folder:
   `npm install && npm test && npm publish --access public`.
   Self-hosted n8n users can install it from that moment (Settings → Community Nodes).
3. For n8n Cloud and the in-app node panel: submit it for verification in the n8n Creator Portal
   (https://creators.n8n.io). Verified nodes can't have runtime dependencies (this one has none) and must
   pass `npx @n8n/scan-community-package n8n-nodes-cadenzova`.
4. Bump `version` in package.json for every release.
