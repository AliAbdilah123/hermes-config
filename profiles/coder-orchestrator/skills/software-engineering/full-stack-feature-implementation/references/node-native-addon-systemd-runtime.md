# Node native addons under systemd

Use when a Node service builds/tests successfully in an interactive shell but crashes or segfaults under systemd while loading a native addon such as `better-sqlite3`.

## Diagnosis

Compare the runtime used to install/build dependencies with the runtime in the unit:

```sh
which node
node -p 'process.version + " " + process.execPath'
/usr/bin/node -p 'process.version + " " + process.execPath'
npm ls better-sqlite3
systemctl status <service> --no-pager
journalctl -u <service> -n 80 --no-pager
```

A native addon is compiled or selected for a specific Node ABI. A unit using `/usr/bin/node` can therefore crash even though `npm test` and `npm start` work in a shell whose `node` resolves elsewhere.

## Fix

Make `ExecStart` use the same absolute Node executable that built/installed the project, or rebuild dependencies with the service runtime. Prefer aligning the runtime explicitly:

```ini
ExecStart=/absolute/path/from-node-process.execPath /srv/app/dist-server/index.js
```

Also create writable database directories before first start; libraries generally create the DB file, not missing parent directories:

```sh
install -d -o <service-user> -g <service-group> /srv/app/data
systemctl daemon-reload
systemctl reset-failed <service>
systemctl restart <service>
```

## Verification

Do not curl immediately once and call startup broken; bounded readiness retries are appropriate after restart:

```sh
for i in 1 2 3 4 5; do
  curl -fsS http://127.0.0.1:<port>/api/health && break
  sleep 1
done
systemctl is-active <service>
```

Then verify the public API route and the actual UI workflow. A public HTML 200 does not prove the API service is healthy.
