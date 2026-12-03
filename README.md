# WinlatorMaliWeb

WinlatorMaliWeb is the project website for **Winlator Mali**. It collects device notes, Mali graphics-driver references and a small set of practical tools in one place. The site is plain HTML, CSS and JavaScript, with no framework or build system.

## Device list

The website uses one numbered list of 21 entries. The Infinix NOTE Edge is first because it is the project's device target. The next 20 entries come from device/GPU combinations listed as working in the FristOneRR PanVK 3.7.0 community compatibility table.

| No. | Device | SoC | Mali GPU | Note |
|---:|---|---|---|---|
| 1 | Infinix NOTE Edge (X6887) | MediaTek Dimensity 7100 | Mali-G610 (MC2 reported) | Project target; Android System graphics default; CSF PanVK not validated |
| 2 | Infinix NOTE 50 Pro | MediaTek Helio G100 Ultimate | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 3 | Infinix NOTE 30 5G | MediaTek Dimensity 6080 | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 4 | TECNO CAMON 20 Pro 5G | MediaTek Dimensity 8050 | Mali-G77 MC9 | PanVK 3.7.0 community report: working |
| 5 | POCO X3 GT | MediaTek Dimensity 1100 | Mali-G77 MC9 | PanVK 3.7.0 community report: working |
| 6 | Samsung Galaxy S21 (Exynos variant) | Samsung Exynos 2100 | Mali-G78 MP14 | PanVK 3.7.0 community report: working |
| 7 | Redmi Note 12 Pro 5G | MediaTek Dimensity 1080 | Mali-G68 MC4 | PanVK 3.7.0 community report: working |
| 8 | Samsung Galaxy M33 5G | Samsung Exynos 1280 | Mali-G68 MP4 | PanVK 3.7.0 community report: working |
| 9 | Samsung Galaxy Tab S9 FE+ | Samsung Exynos 1380 | Mali-G68 MP5 | PanVK 3.7.0 community report: working |
| 10 | Samsung Galaxy A54 5G | Samsung Exynos 1380 | Mali-G68 MP5 | PanVK 3.7.0 community report: working |
| 11 | POCO M6 Pro 4G | MediaTek Helio G99 | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 12 | Samsung Galaxy A15 (4G) | MediaTek Helio G99 | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 13 | Samsung Galaxy A17 4G | MediaTek Helio G99 | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 14 | realme 10 4G | MediaTek Helio G99 | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 15 | POCO M5 | MediaTek Helio G99 | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 16 | Samsung Galaxy A15 5G | MediaTek Dimensity 6100+ | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 17 | vivo Y29s | MediaTek Dimensity 6300 | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 18 | Redmi Note 11 SE 5G | MediaTek Dimensity 700 | Mali-G57 MC2 | PanVK 3.7.0 community report: working |
| 19 | TECNO Spark 10C | Unisoc T606 | Mali-G57 MP1 | PanVK 3.7.0 community report: working |
| 20 | Samsung Galaxy A26 5G | Samsung Exynos 1380 | Mali-G68 MP5 | PanVK 3.7.0 community report: working |
| 21 | Redmi Note 10S | MediaTek Helio G95 | Mali-G76 MC4 | PanVK 3.7.0 community report: working |

The upstream rows describe a community driver report, not a Winlator Mali test result. They do not guarantee that a particular Windows application or game will run. The NOTE Edge is separate: use Android System graphics by default; its optional G610 CSF PanVK path has not been validated on that handset.

## Graphics guidance

- **Android System graphics** is the default baseline for every entry.
- The referenced FristOneRR PanVK build mainly targets Valhall v9 devices using G57, G68, G77 and G78 GPUs.
- Bifrost devices such as G52 and G76 have DXVK version limitations. Check the upstream notes before changing wrappers or DXVK versions.
- Mali G610, G615, G710, G720 and Immortalis are CSF-generation GPUs. The referenced FristOneRR PanVK 3.7.0 build does not list these GPU families as supported.
- A GPU-family match is not proof that the exact phone, firmware or game has been tested.

## Website features

- Search the numbered device list by model, manufacturer, SoC, GPU or notes.
- Filter the list by Mali GPU family.
- Open a device card to see its source, default graphics path and driver caveats.
- Calculate a file's SHA-256 digest in the browser and compare it with a publisher-provided checksum. The selected file is processed locally and is not uploaded.
- Open the source repository, release page and upstream PanVK reference directly.

## Files

- `index.html` — page structure and content.
- `assets/styles.css` — layout, responsive styling and navigation.
- `assets/app.js` — list rendering, search, GPU filtering, device details and SHA-256 checking.
- `data/devices.json` — the numbered 21-device directory and its source notes.
- `assets/favicon.svg` — site icon.
- `.github/workflows/deploy-pages.yml` — catalogue validation and GitHub Pages deployment.

## Run locally

From the repository root, start a local web server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a browser. Opening the HTML file directly with `file://` may prevent the device JSON from loading.

## Publishing

GitHub Pages is configured to publish through the workflow in `.github/workflows/deploy-pages.yml`. A push to `main` runs validation, assembles the static site, uploads the Pages artifact and deploys it. The workflow checks that the directory has 21 consecutive numbers, unique device IDs and the expected source labels.

## Updating device information

Edit `data/devices.json` and keep the list order and `number` values in sync. Each entry should include a device name, SoC, GPU, source label, status note, default graphics driver and source URL. Keep the NOTE Edge first unless the project changes its primary target.

Before describing a device as working, check the linked upstream source and state clearly whether the result is a community report or a test performed by Winlator Mali. Include exact model variants when they matter, such as the Exynos-only Galaxy S21 entry. Remove personal information from logs before sharing them.

## References

- [Winlator Mali source repository](https://github.com/worstpossibleuserlol/Winlator-Mali)
- [Numbered device list in the source branch](https://github.com/worstpossibleuserlol/Winlator-Mali/blob/feature/mali-useful-forks/device_profiles/recommended-devices.md)
- [FristOneRR PanVK compatibility notes](https://github.com/FristOneRR/FristOneRR-Panvk-Driver/blob/main/README.md#device-compatibility)
- [FristOneRR PanVK releases](https://github.com/FristOneRR/FristOneRR-Panvk-Driver/releases)

Device information can change. Review upstream sources before relying on a driver configuration.
