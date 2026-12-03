"""Generate the orbit renderer's cloud opacity, lighting and cirrus texture."""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates


rng = np.random.default_rng(4831)


def smooth_noise(shape, sigma):
    noise = rng.normal(size=shape).astype("float32")
    field = gaussian_filter(noise, sigma, mode="wrap")
    return (field - field.mean()) / field.std()


# Build a periodic 22 km cloud field with a common base and rounded tops.
size = 288
cell = 22.0 / size
heights = np.linspace(.73, 2.66, 43)
dz = heights[1] - heights[0]
plane = (size, size)
groups = smooth_noise(plane, 15) * .53 + smooth_noise(plane, 5.8) * .36
tops = .92 + groups * .83 + smooth_noise(plane, 2.1) * .10
base = .85 + .045 * smooth_noise(plane, 8)
volume = (len(heights), size, size)
coarse = smooth_noise(volume, (3.8, 3.1, 3.1))
fine = smooth_noise(volume, (1.9, 1.5, 1.5))
altitude = heights[:, None, None]
body = np.minimum((altitude - base) * 3.5, (tops - altitude) * 1.6)
density = np.clip((body + .17 * coarse + .069 * fine) * 2.3, 0, 1.3).astype("float32")

# Integrate density towards the southwest light used for the terrain.
optical_depth = np.zeros_like(density)
dx, dz_grid = -.42 / .80 * dz / cell, .36 / .80 * dz / cell
ix, iz = int(np.floor(dx)), int(np.floor(dz_grid))
fx, fz = dx - ix, dz_grid - iz
for k in range(len(heights) - 2, -1, -1):
    previous = optical_depth[k + 1] + .5 * (density[k] + density[k + 1]) * dz * 4.7
    optical_depth[k] = (
        (1 - fx) * (1 - fz) * np.roll(previous, (-iz, -ix), (0, 1))
        + fx * (1 - fz) * np.roll(previous, (-iz, -ix - 1), (0, 1))
        + (1 - fx) * fz * np.roll(previous, (-iz - 1, -ix), (0, 1))
        + fx * fz * np.roll(previous, (-iz - 1, -ix - 1), (0, 1))
    )
illumination = .23 + .77 * np.exp(-optical_depth)

# Image rows ascend from the horizon. Columns span a complete turn.
width, height = 2048, 256
azimuth = (np.arange(width) + .5) * 2 * np.pi / width - np.pi
elevation = (np.arange(height) + .5)[:, None] * .7 / height
transmission = np.ones((height, width))
light = np.zeros_like(transmission)
for k, altitude in enumerate(heights[:-1]):
    for fraction in (.25, .75):
        radius = (altitude + fraction * dz) / np.tan(elevation)
        coordinates = np.broadcast_arrays(
            (size * .47 - radius * np.cos(azimuth) / cell) % size,
            (size * .32 + radius * np.sin(azimuth) / cell) % size,
        )
        layer = (1 - fraction) * density[k] + fraction * density[k + 1]
        source = (1 - fraction) * illumination[k] + fraction * illumination[k + 1]
        mass = map_coordinates(layer, coordinates, order=1, mode="grid-wrap")
        lighting = map_coordinates(source, coordinates, order=1, mode="grid-wrap")
        absorbed = transmission * (1 - np.exp(-mass * dz * 2.5 / np.sin(elevation)))
        light += absorbed * lighting
        transmission -= absorbed
opacity = 1 - transmission

# Sheared high clouds occupy the blue channel and drift independently.
sheet = smooth_noise((512, 512), (2.5, 19)) + .43 * smooth_noise((512, 512), (1.1, 10))
shear = smooth_noise((512, 512), 34) * 19
v, u = np.indices(sheet.shape)
sheet = map_coordinates(sheet, [v + shear + .14 * u, u], order=1, mode="grid-wrap")
radius = 3.8 / np.tan(elevation + .055)
coordinates = np.broadcast_arrays(
    256 - radius * (np.cos(azimuth) - np.sin(azimuth) * .22) * 19,
    256 + radius * np.sin(azimuth) * 19,
)
cirrus = np.clip((map_coordinates(sheet, coordinates, order=1, mode="grid-wrap") - .24) * .37, 0, 1)
cirrus = gaussian_filter(cirrus, (.7, 1.2), mode=("nearest", "wrap"))
# Premultiplied cloud light stays continuous at clear-sky edges and in mipmaps.
channels = np.stack((opacity, light, cirrus), axis=-1)
texture = Image.fromarray((channels.clip(0, 1) * 255).astype("uint8"))
texture.save(Path(__file__).resolve().parent / "dist" / "harbour-sky.webp", quality=93, method=6)
