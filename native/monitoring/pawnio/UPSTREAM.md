# Upstream PawnIO module

XEON HUB embeds the official signed `SmbusI801.bin` module from:

- Project: https://github.com/namazso/PawnIO.Modules
- Release: `0.2.11`
- Source: `SmbusI801.p`
- License: GNU LGPL v2.1 or later; see [COPYING](./COPYING)
- Upstream release archive: https://github.com/namazso/PawnIO.Modules/releases/download/0.2.11/release_0_2_11.zip
- SHA-256: `a0f7d066e7efda28c0e754c1f52dbd8dc280d388ba8575b514a80cb67490530c`

The binary is kept byte-for-byte identical to the upstream signed release. Do not rebuild, modify, strip, or re-sign it: the installed PawnIO driver validates the upstream module signature.

XEON HUB uses only the `ioctl_smbus_xfer` read path to query JEDEC JC-42.4 TSOD temperature registers at addresses `0x18–0x1F`. It does not issue SPD/TSOD write transactions. SMBus access is protected with the shared Windows mutex `Global\\Access_SMBUS.HTP.Method`.
