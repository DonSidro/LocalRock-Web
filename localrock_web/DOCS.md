# LocalRock Web

Control your Roborock vacuums from the Home Assistant sidebar, through your self-hosted
[local_roborock_server](https://github.com/Python-roborock/local_roborock_server).

## Setup

1. Start the app and open **LocalRock** in the sidebar (or **Open web UI**).
2. Enter your local_roborock_server address and sign in, the same as in the LocalRock app.

Only Home Assistant users who are signed in can open the sidebar panel, so the panel needs no
password of its own.

## Options

- **password**: lets you open the page outside Home Assistant too. Set a password, then enter a
  host port for 8080 under **Network** and open `http://<home-assistant>:<port>`. With no password,
  that port refuses everyone.

## Data

The server session and settings are kept in the app's own data folder and included in
Home Assistant backups.
