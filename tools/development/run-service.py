#!/usr/bin/env python3
"""Run one built local service with the private application identity configuration."""
import argparse
import os
import signal
from pathlib import Path
import subprocess
ROOT=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('service',choices=['production','inventory','quality','maintenance'])
p.add_argument('--config',type=Path,default=ROOT/'infra/.env.inventory')
p.add_argument('--seed',action='store_true',help='Explicit demo stock load; fails if inventory is populated')
a=p.parse_args()
env=os.environ.copy()
# Quality and Maintenance call no other service: they need no application identity.
for line in a.config.read_text().splitlines() if a.service in ('production','inventory') else []:
    if line and not line.startswith('#'):
        k,v=line.split('=',1)
        if k not in ('INVENTORY_SERVICE_SUBJECT','INVENTORY_CLIENT_SECRET'): raise ValueError('Configurazione inattesa')
        env[k]=v
cmd=['java','-jar',str(ROOT/f'backend/services/{a.service}/target/{a.service}-0.0.1-SNAPSHOT.jar')]
if a.seed:
    if a.service!='inventory':p.error('--seed richiede inventory')
    cmd+=['--inventory.demo.load=true']
proc=subprocess.Popen(cmd,env=env)
# Forward termination to Java: stopping this wrapper must not leave an orphan JVM on the port.
def forward(signum,frame):proc.send_signal(signum)
for name in ('SIGTERM','SIGHUP'):
    if hasattr(signal,name):signal.signal(getattr(signal,name),forward)
try:raise SystemExit(proc.wait())
except KeyboardInterrupt:raise SystemExit(proc.wait())  # Ctrl+C reaches Java too: wait for its shutdown.
