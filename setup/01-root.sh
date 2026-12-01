#!/usr/bin/env bash
# Agentservern, steg 1 av 2: körs av en användare med sudo (ali) på servern.
#
# Skapar användaren "agent" som Claude-agenterna körs som.
# agent får medvetet INGEN sudo och INGEN docker-grupp:
# docker-gruppen är i praktiken root, och agenten ska aldrig kunna röra
# andra tjänster på servern, databaser eller systemet.
#
# Kör så här på servern:  bash 01-root.sh
set -euo pipefail

AGENT_USER="agent"
# Publika nycklar som får logga in som agent (fyll i din egen).
AUTHORIZED_KEYS='ssh-ed25519 AAAA...din-publika-nyckel... du@dator'

if ! id "$AGENT_USER" >/dev/null 2>&1; then
  # Inget lösenord: inloggning går bara med SSH-nyckel.
  sudo adduser --disabled-password --gecos "" "$AGENT_USER"
fi

sudo install -d -m 700 -o "$AGENT_USER" -g "$AGENT_USER" "/home/$AGENT_USER/.ssh"
echo "$AUTHORIZED_KEYS" | sudo tee "/home/$AGENT_USER/.ssh/authorized_keys" >/dev/null
sudo chown "$AGENT_USER:$AGENT_USER" "/home/$AGENT_USER/.ssh/authorized_keys"
sudo chmod 600 "/home/$AGENT_USER/.ssh/authorized_keys"

sudo apt-get update
sudo apt-get install -y tmux gh

# Linger: låter agentens processer (tmux, bakgrundssessioner) leva vidare
# när ingen är inloggad. Utan det dödar systemd allt vid utloggning.
sudo loginctl enable-linger "$AGENT_USER"

echo "KLART: kör nu 02-agent.sh som $AGENT_USER"
