# SP-08 probe (scratch branch, not merged)

Shows what a Build-stage container can reach on a laptop. It creates one temporary network and one
container through the run socket proxy, tries TCP connections, then removes both. It sends no data.

1. Start the stack in your ChainOps folder: `pnpm dev`. Wait until the web page opens.
2. In a second terminal, in the same folder:

   ```bash
   git fetch origin 108-sp08-probe
   git worktree add ../chainops-sp08 origin/108-sp08-probe
   node ../chainops-sp08/spike-108/run.mjs
   ```

3. Paste the whole output into a comment on #108. Your LAN address is already replaced.
4. Clean up: `git worktree remove ../chainops-sp08`.
