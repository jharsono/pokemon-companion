# Pokémon Companion, on the bar

The Pokémon Companion as a JavaScript app that runs on the BUSY Bar itself. It
needs no computer and no Wi-Fi after the installation. The bar needs firmware
1.3.1 or later.

The app has the same sprites, walk and chooser as `pokemon-companion/app.py`:

| Input | Menu closed | Menu open |
| --- | --- | --- |
| Click the dial, or START | Open the chooser | Keep the Pokémon |
| Double click | Open the "Sort by" screen | Open the "Sort by" screen |
| Turn the dial | | Next Pokémon, or the other order |
| BACK | Leave the app | Cancel |

The bar keeps the Pokémon and the order when the app closes.

The Setup page of the app, on the bar and in its web interface, has two settings.
The app reads them when it starts:

| Setting | Values |
| --- | --- |
| Walk speed | Slow, Normal, Fast |
| Menu time, s | 3 to 30 seconds without input before the menu closes |

## Build and install

The build uses the official
[BUSY Bar Emulator](https://github.com/busy-app/busybar-emulator), which brings
its own Node and build tools. Its command line is
`~/.busy-emulator/bin/busy-emulator`, here `busy-emulator`.

```bash
python3 ../tools/package_on_device.py    # copy the sprites into src/. Git ignores them.
npm install                              # once
busy-emulator dev --once                 # build, and run in the emulator
```

To install the app on a bar over USB:

```bash
key=$(curl -s -X POST http://10.0.4.20/api/apps/stage \
    --data-binary @dist/app.jharsono.pokemon-companion.tgz |
    python3 -c 'import json, sys; print(json.load(sys.stdin)["install_key"])')
curl -X POST "http://10.0.4.20/api/apps/install?install_key=$key"
```

Then turn the mode selector to APPS and choose Pokemon.

## Test

```bash
npm test                                             # the logic, on Node 22.6 or later
busy-emulator typecheck
cd .. && uv run pytest tests/test_e2e_on_device.py   # in the running emulator
```
