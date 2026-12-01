#!/usr/bin/env bash
# Agentservern, steg 2 av 2: körs som användaren "agent" (ingen sudo behövs).
#
# Installerar Node (LTS via nvm) och Claude Code i agentens hemkatalog.
# Allt hamnar under /home/agent, så systemet påverkas inte.
#
# Kör så här:  ssh agent@<din-server> 'bash -s' < 02-agent.sh
set -euo pipefail
cd "$HOME"

NVM_VERSION="v0.40.1"

# Node via nvm: rätt version per användare, ingen sudo, lätt att byta.
if [ ! -s "$HOME/.nvm/nvm.sh" ]; then
  curl -fsSL "https://raw.githubusercontent.com/nvm-sh/nvm/${NVM_VERSION}/install.sh" | bash
fi
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm install --lts
nvm alias default "lts/*"

# Claude Code, officiell installation. Fungerar även på äldre CPU:er utan AVX2
# (testat 2026-11-02, version 2.1.316).
curl -fsSL https://claude.ai/install.sh | bash
mkdir -p "$HOME/.local/bin"

# Ubuntus .bashrc avbryter direkt för icke-interaktiva skal. ssh-kommandon
# och tmux-jobb skulle då sakna PATH. Därför läggs PATH överst.
if ! grep -q "agentservern" "$HOME/.bashrc"; then
  {
    echo '# agentservern: PATH för icke-interaktiva skal (ssh-kommandon, tmux)'
    echo 'export PATH="$HOME/.local/bin:$PATH"'
    echo 'export NVM_DIR="$HOME/.nvm"; [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"'
    echo
    cat "$HOME/.bashrc"
  } > "$HOME/.bashrc.new" && mv "$HOME/.bashrc.new" "$HOME/.bashrc"
fi
if ! grep -q "agentservern" "$HOME/.profile"; then
  printf '\n# agentservern\n[ -f ~/.bashrc ] && . ~/.bashrc\n' >> "$HOME/.profile"
fi

echo "node $(node -v), claude $("$HOME/.local/bin/claude" --version)"
echo "Nästa steg (manuellt): logga in med 'claude' och 'gh auth login --with-token'."
