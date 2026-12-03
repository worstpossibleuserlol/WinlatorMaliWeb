# WinlatorMaliWeb

WinlatorMaliWeb is the project website and device-compatibility reference for **Winlator Mali**, a community-driven effort focused on Windows compatibility on Android devices that use Arm Mali graphics processors. The project brings device information, graphics-driver research, compatibility notes, documentation links, and community-reported results together in one place.

The goal is to make Mali-device information easier to understand. Mali GPUs cover several different architectures and driver paths, so a device name alone cannot guarantee that a particular Windows application or game will run. Results can depend on the phone or tablet model, SoC, Android version, kernel and graphics interfaces, Vulkan implementation, graphics wrapper, DXVK version, game, and container settings. This README therefore separates devices with community-reported PanVK results from additional experimental candidates.

> **Compatibility notice:** A device listed here is not a promise that every Windows game works, and it is not a performance guarantee. Unless a row explicitly says that Winlator Mali independently tested a device, treat the result as a community or upstream report. Do not interpret a GPU-family match as proof that the exact handset, firmware, or driver combination is validated.

## Device compatibility at a glance

| Group | Count | Meaning |
|---|---:|---|
| Recommended devices | 10 | One project-selected target plus nine devices selected from upstream community PanVK working reports |
| Other community-reported working devices | 16 | Remaining entries from the upstream working-device list; not in the ten-device shortlist |
| Experimental candidates | 50 | Additional device targets; not independently tested by Winlator Mali |
| **Total listed device entries** | **76** | Ten recommended, sixteen other community-reported, and fifty experimental entries |

The recommendation list distinguishes the Infinix NOTE Edge from the other nine devices. NOTE Edge is a project-selected recommendation using Android System graphics by default; its optional G610 CSF PanVK driver is not validated on that handset. The other nine were selected from device/GPU combinations marked working by FristOneRR PanVK 3.7.0. Those are upstream community reports, not independent testing or certification by Winlator Mali.

## Recommended devices

The following is the ten-device recommendation shortlist. Android System graphics remains the default baseline in the project profiles. The nine PanVK entries below were selected because the upstream compatibility table reports their device/GPU combinations as working; exact firmware and game compatibility can still vary.

| No. | Device | SoC | Mali GPU | Basis / notes |
|---:|---|---|---|---|
| 1 | Infinix NOTE Edge (X6887) | MediaTek Dimensity 7100 | Mali-G610 (MC2 reported) | Project-selected; Android System graphics default; CSF PanVK unvalidated |
| 2 | Infinix NOTE 50 Pro | MediaTek Helio G100 Ultimate | Mali-G57 MC2 | Upstream PanVK reports working |
| 3 | Infinix NOTE 30 5G | MediaTek Dimensity 6080 | Mali-G57 MC2 | Upstream PanVK reports working |
| 4 | TECNO CAMON 20 Pro 5G | MediaTek Dimensity 8050 | Mali-G77 MC9 | Upstream PanVK reports working |
| 5 | POCO X3 GT | MediaTek Dimensity 1100 | Mali-G77 MC9 | Upstream PanVK reports working |
| 6 | Samsung Galaxy S21 (Exynos variant) | Samsung Exynos 2100 | Mali-G78 MP14 | Upstream PanVK reports working; PANVK_ATOM_STRIDE=56 |
| 7 | Redmi Note 12 Pro 5G | MediaTek Dimensity 1080 | Mali-G68 MC4 | Upstream PanVK reports working |
| 8 | Samsung Galaxy M33 5G | Samsung Exynos 1280 | Mali-G68 MP4 | Upstream PanVK reports working |
| 9 | Samsung Galaxy Tab S9 FE+ | Samsung Exynos 1380 | Mali-G68 MP5 | Upstream PanVK reports working |
| 10 | Samsung Galaxy A54 5G | Samsung Exynos 1380 | Mali-G68 MP5 | Upstream PanVK reports working; PANVK_ATOM_STRIDE=56 |

**Infinix NOTE Edge details:** Its reported Mali-G610 maps to the CSF-capable generation, but its optional G610 CSF PanVK path remains unvalidated on this exact handset. Use Android System graphics by default. This recommendation does not certify the optional driver or every game.

**Model-specific PanVK notes:** The Samsung Galaxy S21 recommendation applies to the Exynos 2100 variant, not Snapdragon models. The upstream table specifies `PANVK_ATOM_STRIDE=56` for Galaxy S21 and Galaxy A54 5G. Do not apply a model-specific environment variable to unrelated devices.

## Other community-reported working devices

These 16 named entries remain in the upstream community compatibility list, but are not part of the ten-device recommendation shortlist.

| Device | SoC | Mali GPU | Upstream report |
|---|---|---|---|
| POCO M6 Pro 4G | MediaTek Helio G99 | Mali-G57 MC2 | PanVK developer device; upstream reports working |
| Samsung Galaxy A15 (4G) | MediaTek Helio G99 | Mali-G57 MC2 | Upstream reports working |
| Samsung Galaxy A17 4G | MediaTek Helio G99 | Mali-G57 MC2 | Upstream reports working |
| realme 10 4G | MediaTek Helio G99 | Mali-G57 MC2 | Upstream reports working |
| POCO M5 | MediaTek Helio G99 | Mali-G57 MC2 | Upstream reports working |
| Samsung Galaxy A15 5G | MediaTek Dimensity 6100+ | Mali-G57 MC2 | Upstream reports working |
| vivo Y29s | MediaTek Dimensity 6300 | Mali-G57 MC2 | Upstream reports working |
| Redmi Note 11 SE 5G | MediaTek Dimensity 700 | Mali-G57 MC2 | Upstream reports working |
| TECNO Spark 10C | Unisoc T606 | Mali-G57 MP1 | Upstream reports working |
| Samsung Galaxy A26 5G | Samsung Exynos 1380 | Mali-G68 MP5 | Upstream reports working |
| Redmi Note 10S | MediaTek Helio G95 | Mali-G76 MC4 | Upstream reports working |
| POCO M5s | MediaTek Helio G95 | Mali-G76 MC4 | Upstream reports working |
| TECNO CAMON 17 Pro | MediaTek Helio G95 | Mali-G76 MC4 | Upstream reports working; DXVK 1.x only |
| OPPO A38 | MediaTek Helio G85 | Mali-G52 MC2 | Upstream reports working |
| Redmi 13C | MediaTek Helio G85 | Mali-G52 MC2 | Upstream reports working |
| RGVITA tablet | Unisoc T618 | Mali-G52 MC2 | Upstream reports working |

## Experimental devices

The following **50 additional devices** are experimental candidates. They are useful targets for compatibility research, but they have **not been independently tested by Winlator Mali**. A family-level PanVK status only describes the reference driver's reported support for a GPU family; it does not prove that the exact device works.

For every experimental entry, keep **Android System graphics** as the default. Treat optional PanVK driver paths as unverified unless device-specific testing establishes otherwise. Devices with CSF-generation GPUs are particularly important to distinguish from older Job Manager GPUs: the referenced FristOneRR PanVK 3.7.0 project does not list G610/G615/G710/G720/Immortalis CSF GPUs as supported.

| Experimental device | SoC | Mali GPU | Reference status |
|---|---|---|---|
| Samsung Galaxy A53 5G (Exynos variant) | Samsung Exynos 1280 | Arm Mali-G68 MP4 | family supported device unverified |
| Huawei P40 Pro 5G | HiSilicon Kirin 990 5G | Arm Mali-G76 MP16 | family supported with dxvk limits |
| Huawei Mate 30 Pro | HiSilicon Kirin 990 | Arm Mali-G76 MP16 | family supported with dxvk limits |
| Xiaomi Redmi Note 8 Pro | MediaTek Helio G90T | Arm Mali-G76 MC4 | family supported with dxvk limits |
| realme 6 | MediaTek Helio G90T | Arm Mali-G76 | family supported with dxvk limits |
| Samsung Galaxy A50 | Samsung Exynos 9610 | Arm Mali-G72 MP3 | family supported device unverified |
| realme C55 | MediaTek Helio G88 | Arm Mali-G52 | family supported with dxvk limits |
| Xiaomi Redmi 10 | MediaTek Helio G88 | Arm Mali-G52 | family supported with dxvk limits |
| OPPO A5 Pro 5G | MediaTek Dimensity 6300 | Arm Mali-G57 MC2 | family supported device unverified |
| Infinix HOT 50 5G | MediaTek Dimensity 6300 | Arm Mali-G57 | family supported device unverified |
| TECNO SPARK 30C 5G | MediaTek Dimensity 6300 | Arm Mali-G57 | family supported device unverified |
| Xiaomi Redmi 13C 5G | MediaTek Dimensity 6100+ | Arm Mali-G57 MC2 | family supported device unverified |
| Xiaomi Redmi Note 13 5G | MediaTek Dimensity 6080 | Arm Mali-G57 | family supported device unverified |
| TECNO POVA 5 Pro 5G | MediaTek Dimensity 6080 | Arm Mali-G57 MC2 | family supported device unverified |
| POCO X4 GT | MediaTek Dimensity 8100 | Arm Mali-G610 MC6 | unsupported by fristonerr 3 7 |
| realme GT Neo 3 | MediaTek Dimensity 8100 | Arm Mali-G610 MC6 | unsupported by fristonerr 3 7 |
| Xiaomi Redmi K50 | MediaTek Dimensity 8100 | Arm Mali-G610 (6-core) | unsupported by fristonerr 3 7 |
| Xiaomi 13T | MediaTek Dimensity 8200-Ultra | Arm Mali-G610 | unsupported by fristonerr 3 7 |
| POCO X6 Pro | MediaTek Dimensity 8300-Ultra | Arm Mali-G615 | unsupported by fristonerr 3 7 |
| Xiaomi 14T Pro | MediaTek Dimensity 9300+ | Arm Immortalis-G720 MC12 | unsupported by fristonerr 3 7 |
| vivo X90 Pro | MediaTek Dimensity 9200 | Arm Immortalis-G715 | unsupported by fristonerr 3 7 |
| vivo X100 | MediaTek Dimensity 9300 | Arm Immortalis-G720 (core count not specified here) | unsupported by fristonerr 3 7 |
| vivo X80 | MediaTek Dimensity 9000 | Arm Mali-G710 | unsupported by fristonerr 3 7 |
| Infinix GT 10 Pro | MediaTek Dimensity 8050 | Arm Mali-G77 MC9 | family supported device unverified |
| OnePlus Nord 2 5G | MediaTek Dimensity 1200-AI | Arm Mali-G77 MC9 | family supported device unverified |
| TECNO CAMON 20 Premier 5G | MediaTek Dimensity 8050 | Arm Mali-G77 MC9 | family supported device unverified |
| Samsung Galaxy S21 Ultra (Exynos 2100 variant) | Samsung Exynos 2100 | Arm Mali-G78 MP14 | family supported device unverified |
| Samsung Galaxy S20 Ultra (Exynos 990 variant) | Samsung Exynos 990 | Arm Mali-G77 MP11 | family supported device unverified |
| Huawei Mate 40 Pro | HiSilicon Kirin 9000 | Arm Mali-G78 MP24 | family supported device unverified |
| Xiaomi Redmi K50 Pro | MediaTek Dimensity 9000 | Arm Mali-G710 (10-core) | unsupported by fristonerr 3 7 |
| Samsung Galaxy A32 4G | MediaTek Helio G80 | Arm Mali-G52 MC2 | family supported with dxvk limits |
| Samsung Galaxy A31 | MediaTek Helio P65 | Arm Mali-G52 MC2 | family supported with dxvk limits |
| Samsung Galaxy A22 5G | MediaTek Dimensity 700 | Arm Mali-G57 MC2 | family supported device unverified |
| realme Narzo 50 | MediaTek Helio G96 | Arm Mali-G57 MC2 | family supported device unverified |
| realme 8i | MediaTek Helio G96 | Arm Mali-G57 MC2 | family supported device unverified |
| realme Narzo 50 5G | MediaTek Dimensity 810 | Arm Mali-G57 MC2 | family supported device unverified |
| Xiaomi Redmi Note 11S | MediaTek Helio G96 | Arm Mali-G57 MC2 | family supported device unverified |
| OPPO A78 5G | MediaTek Dimensity 700 (MT6833) | Arm Mali-G57 MC2 | family supported device unverified |
| OPPO Reno7 5G (CPH2371) | MediaTek Dimensity 900 | Arm Mali-G68 MC4 | family supported device unverified |
| OPPO Reno8 5G | MediaTek Dimensity 1300 | Arm Mali-G77 MC9 | family supported device unverified |
| vivo Y27 5G | MediaTek Dimensity 6020 | Arm Mali-G57 MC2 | family supported device unverified |
| vivo Y36 5G | MediaTek Dimensity 6020 | Arm Mali-G57 MC2 | family supported device unverified |
| vivo V25e | MediaTek Helio G99 | Arm Mali-G57 MC2 | family supported device unverified |
| Xiaomi 11T | MediaTek Dimensity 1200-Ultra | Arm Mali 9-core GPU (exact model not specified on Xiaomi spec page) | gpu family not confirmed |
| Xiaomi Redmi K40 Gaming Edition | MediaTek Dimensity 1200 | Arm Mali-G77 MC9 | family supported device unverified |
| Huawei P30 | HiSilicon Kirin 980 | Arm Mali-G76 MP10 | family supported with dxvk limits |
| Huawei nova 5T | HiSilicon Kirin 980 | Arm Mali-G76 (core count not specified on Huawei spec page) | family supported with dxvk limits |
| Huawei nova 7i | HiSilicon Kirin 810 | Arm Mali-G52 MP6 | family supported with dxvk limits |
| HONOR 9X (Kirin 710F variant) | HiSilicon Kirin 710F | Arm Mali-G51 MP4 | not listed by upstream |
| Lenovo Tab P11 Plus | MediaTek Helio G90T | Arm Mali-G76 MC4 | family supported with dxvk limits |

## Understanding the status labels

- **Project-recommended:** A device specifically selected by this project as a recommendation. For the Infinix NOTE Edge, this means using Android System graphics by default; it is not a certification of its optional CSF PanVK driver.
- **Community-reported working:** A device/GPU combination that the referenced upstream PanVK compatibility table marks as working. It is not the same as an independent test by this website.
- **Experimental:** A candidate device added for research. Exact-device compatibility has not been confirmed by Winlator Mali.
- **Family supported, device unverified:** The reference driver reports support for the GPU family, but the exact handset still needs testing.
- **Family supported with DXVK limits:** The GPU family has reported PanVK support, but particular DXVK versions may not work. Check the upstream version-specific notes.
- **CSF / unsupported by the reference build:** The device uses a newer CSF GPU family that the referenced FristOneRR PanVK 3.7.0 build does not list as supported.
- **GPU family unconfirmed or not listed:** Available specifications or the reference compatibility table do not establish a reliable family-level conclusion.

## Graphics-driver guidance

Android System graphics is the default recommendation for all device entries in this README. It is the safest baseline for a compatibility reference because an experimental driver should not silently replace a working system graphics path. Optional PanVK drivers should only be selected after checking device-specific instructions and understanding the limitations of the exact build.

PanVK compatibility is not determined only by the GPU's marketing name. Android kernel interfaces, GPU architecture generation, Vulkan support, driver build options, memory handling, and application integration can all matter. In particular, CSF support is a separate technical track from older Mali Job Manager GPU support. A G610 or G615 phone should not be assumed to work with a driver build intended for G57, G68, G77, or G78 devices.

## Downloads and file verification

When project APKs, driver packages, or other release files are published, use the release page and its accompanying notes as the source of truth. A checksum is useful for checking whether a downloaded file matches the published release. **SHA-256** is the recommended checksum algorithm for this project. A matching checksum confirms that the file matches the published digest; it does not prove that the file is safe or that it is compatible with a particular device.

Do not install unofficial driver packages solely because a device appears in the experimental table. Read the release notes, verify the source, and keep a copy of the original configuration before making changes.

## Contributing device information

Device reports are most useful when they include the full device model, SoC, exact GPU name, Android version, firmware build, kernel version, graphics driver, Vulkan information, container settings, wrapper and DXVK versions, and the application or game tested. Include what worked and what failed, rather than reporting only that a device is supported. Screenshots or logs can help, but remove personal information before sharing them.

A device should only be promoted from experimental after repeatable, device-specific tests provide enough evidence. A single successful launch is useful evidence, but it is not the same as broad compatibility across games and workloads. If a report is based on another project's driver or device table, identify that source clearly.

## References

- [Winlator Mali source repository](https://github.com/worstpossibleuserlol/Winlator-Mali)
- [Winlator Mali device compatibility notes](https://github.com/worstpossibleuserlol/Winlator-Mali/blob/feature/mali-useful-forks/device_profiles/recommended-devices.md)
- [Winlator Mali experimental device matrix](https://github.com/worstpossibleuserlol/Winlator-Mali/blob/feature/mali-useful-forks/device_profiles/extended-targets.json)
- [FristOneRR PanVK README and device compatibility table](https://github.com/FristOneRR/FristOneRR-Panvk-Driver/blob/main/README.md#device-compatibility)
- [FristOneRR PanVK releases](https://github.com/FristOneRR/FristOneRR-Panvk-Driver/releases)

The upstream compatibility list and experimental device matrix can change. Review the linked sources before relying on a device status for a new installation.


---

## Website

WinlatorMaliWeb includes a responsive, static website frontend.

### Website features

- Search the 76-entry device directory by model, SoC, GPU or notes.
- Filter by recommended, community-reported or experimental status.
- Filter by Mali GPU family and open device details with source references.
- Read driver-family guidance for Job Manager and CSF GPU generations.
- Calculate a file's SHA-256 digest in the browser and compare it with a publisher-provided checksum. The selected file is processed locally; it is not uploaded by the checker.
- Open the project source, release page and upstream PanVK references.

### Files

- `index.html` — website layout and page content.
- `assets/styles.css` — responsive visual design and mobile navigation styles.
- `assets/app.js` — device search, filters, device details and SHA-256 checker.
- `data/devices.json` — catalogue of 10 recommended, 16 other community-reported and 50 experimental device entries.
- `assets/favicon.svg` — site icon.

### Preview locally

Use a local HTTP server from the repository root (not a direct `file://` URL):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

### Publish with GitHub Pages

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Select the `main` branch and the `/(root)` folder, then save.
4. Once GitHub Pages finishes publishing, use the Pages URL displayed in repository settings.

The site is plain HTML, CSS and JavaScript and does not require a package manager or build step.
