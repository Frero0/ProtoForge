#!/usr/bin/env python3
"""Run one built local service with the private application identity configuration."""
import argparse
import os
from pathlib import Path
import subprocess
ROOT=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('service',choices=['production','inventory'])
p.add_argument('--config',type=Path,default=ROOT/'infra/.env.inventory')
p.add_argument('--seed',action='store_true',help='Explicit demo stock load; fails if inventory is populated')
a=p.parse_args()
env=os.environ.copy()
for line in a.config.read_text().splitlines():
    if line and not line.startswith('#'):
        k,v=line.split('=',1)
        if k not in ('INVENTORY_SERVICE_SUBJECT','INVENTORY_CLIENT_SECRET'): raise ValueError('Configurazione inattesa')
        env[k]=v
cmd=['java','-jar',str(ROOT/f'backend/services/{a.service}/target/{a.service}-0.0.1-SNAPSHOT.jar')]
if a.seed:
    if a.service!='inventory':p.error('--seed richiede inventory')
    cmd+=['--inventory.demo.load=true']
raise SystemExit(subprocess.call(cmd,env=env))
