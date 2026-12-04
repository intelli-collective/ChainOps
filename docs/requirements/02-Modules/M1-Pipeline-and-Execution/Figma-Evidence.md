# M1 current Figma evidence

**FIGMA-OBSERVED only.** File `WS4Vdr0VXtoBYKx1FatKyX`, page `ChainOps-Final-Nov-18` (`5266:40942`). This is structural text/prototype evidence, not implementation evidence or pixel-level visual review. Direct children and instance descendants were extracted from the authorized current page. Hidden nodes are marked; an empty prototype reaction is not a working action. Raw action transition details remain in the global interaction matrix.

## 04 · M5 · orgIntegrations — `5266:45347`

Features: M1.1.F01. State: Connected organization integration.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:45349;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:45352` | hidden | ChainOps Team / Organization |
| `I5266:45353;4951:16001` | visible | Select your Organization |
| `I5266:45353;4951:16003` | visible | ChainOps Team |
| `I5266:45354;4427:57455;4427:57361` | visible | Projects |
| `I5266:45354;4427:57486;4427:57365` | visible | People / Roles |
| `I5266:45354;4427:57500;4451:83` | visible | Integrations |
| `I5266:45354;4427:57514;4427:57373` | visible | Settings |
| `5266:45359` | visible | Organization |
| `5266:45362` | visible | Integrations |
| `5266:45364` | visible | Integrations |
| `5266:45365` | visible | Manage connections available to projects in this organization. |
| `5266:45367` | visible | GitHub |
| `5266:45368` | visible | Connected · chainops-team |
| `5266:45369` | visible | Authorize repositories here. Link each repository when creating a project. |
| `I5266:45370;2:71` | visible | Manage GitHub connection |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:45349;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:45349;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `I5266:45353;4951:16002` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46304` — ChainOps / Organizations / Popup |
| `I5266:45354;4427:57455` | ChainOps / Navigation / Organization / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:45354;4427:57486` | ChainOps / Navigation / Organization / People / Roles (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41361` — 09 · M5 · orgPeople |
| `I5266:45354;4427:57514` | ChainOps / Navigation / Organization / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41413` — 10 · M5 · orgSettings |
| `5266:45359` | Breadcrumb / Organization (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |

## 21 · M1 · repo — `5266:42006`

Features: M1.1.F01, M1.1.F02. State: Repository wizard step.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42008;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42011` | hidden | ChainOps Team / Organization |
| `I5266:42012;4951:16001` | visible | Select your Organization |
| `I5266:42012;4951:16003` | visible | ChainOps Team |
| `I5266:42013;4427:57455;4451:75` | visible | Projects |
| `I5266:42013;4427:57486;4427:57365` | visible | People / Roles |
| `I5266:42013;4427:57500;4427:57369` | visible | Integrations |
| `I5266:42013;4427:57514;4427:57373` | visible | Settings |
| `5266:42018` | visible | Build |
| `5266:42021` | visible | Projects |
| `5266:42024` | visible | Connect your repository |
| `5266:42026` | visible | Connect your repository |
| `5266:42027` | visible | Link your repository to enable automated builds, security checks and deployments. |
| `I5266:42029;5010:437;5010:308` | visible | ✓ |
| `I5266:42029;5010:437;5010:311` | visible | Project details |
| `I5266:42029;5010:437;5010:312` | visible | Name, description and framework |
| `I5266:42029;5010:446;5010:316` | visible | 2 |
| `I5266:42029;5010:446;5010:320` | visible | Connect repository |
| `I5266:42029;5010:446;5010:321` | visible | Link your source code |
| `I5266:42029;5010:455;5010:325` | visible | 3 |
| `I5266:42029;5010:455;5010:329` | visible | Configure pipeline |
| `I5266:42029;5010:455;5010:330` | visible | Set up build and security checks |
| `I5266:42029;5010:464;5010:325` | visible | 4 |
| `I5266:42029;5010:464;5010:329` | visible | Invite team |
| `I5266:42029;5010:464;5010:330` | visible | Invite members and assign roles |
| `I5266:42029;5010:473;5010:325` | visible | 5 |
| `I5266:42029;5010:473;5010:329` | visible | Review & create |
| `I5266:42029;5010:473;5010:330` | visible | Confirm project and team access |
| `5266:42031` | visible | GitHub account |
| `I5266:42033;5148:11374` | visible | Install GitHub App |
| `5266:42034` | visible | Install the app to choose which repositories ChainOps can access. |
| `5266:42036` | visible | Organization / Account |
| `I5266:42037;2:74` | visible | chainops-team                                ⌄ |
| `5266:42039` | visible | Repository |
| `I5266:42040;2:74` | visible | chainvault                                   ⌄ |
| `5266:42042` | visible | Default branch |
| `I5266:42043;2:74` | visible | main                                         ⌄ |
| `5266:42044` | visible | Push events arrive automatically through the ChainOps GitHub App. |
| `I5266:42046;2:71` | visible | ← Back |
| `I5266:42047;2:67` | visible | Connect repository → |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42008;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42008;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `I5266:42012;4951:16002` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46304` — ChainOps / Organizations / Popup |
| `I5266:42013;4427:57455` | ChainOps / Navigation / Organization / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42013;4427:57486` | ChainOps / Navigation / Organization / People / Roles (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41361` — 09 · M5 · orgPeople |
| `I5266:42013;4427:57500` | ChainOps / Navigation / Organization / Integrations (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45347` — 04 · M5 · orgIntegrations |
| `I5266:42013;4427:57514` | ChainOps / Navigation / Organization / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41413` — 10 · M5 · orgSettings |
| `5266:42021` | Breadcrumb / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `5266:42024` | Breadcrumb / Connect your repository (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42029;5010:437;5010:311` | Title (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41447` — 11 · M5 · projectDetails |
| `5266:42033` | Add to github button (visible) | {"type": "ON_CLICK"} | NODE / CHANGE_TO → `5148:11695` (outside current-page export; definition may be in source component) |
| `5266:42046` | ← Back (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41447` — 11 · M5 · projectDetails |
| `5266:42047` | Connect repository → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42048` — 22 · M1 · ciSetup |

## 22 · M1 · ciSetup — `5266:42048`

Features: M1.2.F01. State: Pipeline wizard step.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42050;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42053` | hidden | ChainOps Team / Organization |
| `I5266:42054;4951:16001` | visible | Select your Organization |
| `I5266:42054;4951:16003` | visible | ChainOps Team |
| `I5266:42055;4427:57455;4451:75` | visible | Projects |
| `I5266:42055;4427:57486;4427:57365` | visible | People / Roles |
| `I5266:42055;4427:57500;4427:57369` | visible | Integrations |
| `I5266:42055;4427:57514;4427:57373` | visible | Settings |
| `5266:42060` | visible | Build |
| `5266:42063` | visible | Projects |
| `5266:42066` | visible | Configure pipeline |
| `5266:42068` | visible | Configure pipeline |
| `5266:42069` | visible | Set the build and test commands for your project. |
| `I5266:42071;5010:483;5010:308` | visible | ✓ |
| `I5266:42071;5010:483;5010:311` | visible | Project details |
| `I5266:42071;5010:483;5010:312` | visible | Name, description and framework |
| `I5266:42071;5010:492;5010:308` | visible | ✓ |
| `I5266:42071;5010:492;5010:311` | visible | Connect repository |
| `I5266:42071;5010:492;5010:312` | visible | Link your source code |
| `I5266:42071;5010:501;5010:316` | visible | 3 |
| `I5266:42071;5010:501;5010:320` | visible | Configure pipeline |
| `I5266:42071;5010:501;5010:321` | visible | Set up build and security checks |
| `I5266:42071;5010:510;5010:325` | visible | 4 |
| `I5266:42071;5010:510;5010:329` | visible | Invite team |
| `I5266:42071;5010:510;5010:330` | visible | Invite members and assign roles |
| `I5266:42071;5010:519;5010:325` | visible | 5 |
| `I5266:42071;5010:519;5010:329` | visible | Review & create |
| `I5266:42071;5010:519;5010:330` | visible | Confirm project and team access |
| `5266:42073` | visible | Build & test |
| `5344:12686` | visible | Root directory |
| `I5344:12687;2:74` | visible | ./ |
| `5344:12689` | visible | Node version |
| `I5344:12690;2:74` | visible | 20 LTS |
| `5344:12694` | visible | Install command |
| `I5344:12695;2:74` | visible | npm ci |
| `5266:42075` | visible | Build command |
| `I5266:42076;2:74` | visible | npx hardhat compile |
| `5266:42078` | visible | Test command |
| `I5266:42079;2:74` | visible | npx hardhat test |
| `5266:42083` | hidden | Pipeline trigger |
| `5266:42085` | visible | Required stages: Build → Test → Slither → Policy. Runs on every push to main, or manually. |
| `I5266:42087;2:71` | visible | ← Back |
| `I5266:42088;2:67` | visible | Invite team → |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42050;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42050;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `I5266:42054;4951:16002` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46304` — ChainOps / Organizations / Popup |
| `I5266:42055;4427:57455` | ChainOps / Navigation / Organization / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42055;4427:57486` | ChainOps / Navigation / Organization / People / Roles (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41361` — 09 · M5 · orgPeople |
| `I5266:42055;4427:57500` | ChainOps / Navigation / Organization / Integrations (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45347` — 04 · M5 · orgIntegrations |
| `I5266:42055;4427:57514` | ChainOps / Navigation / Organization / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41413` — 10 · M5 · orgSettings |
| `5266:42063` | Breadcrumb / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `5266:42066` | Breadcrumb / Configure pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42071;5010:483;5010:311` | Title (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41447` — 11 · M5 · projectDetails |
| `I5266:42071;5010:492;5010:311` | Title (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42006` — 21 · M1 · repo |
| `5266:42087` | ← Back (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42006` — 21 · M1 · repo |
| `5266:42088` | Invite team → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41488` — 12 · M5 · team |

## 23 · M1 · runs — `5266:42089`

Features: M1.3.F03, M1.4.F02, M1.4.F03. State: Run list, mixed outcomes.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42091;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42099` | visible | All Projects |
| `I5266:42100;4840:27605` | visible | ChainOps Team |
| `I5266:42100;4913:154575` | visible | ChainVault |
| `5266:42101` | hidden | ChainOps Team / ChainVault |
| `I5266:42102;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42102;4309:20536` | visible | BUILD |
| `I5266:42102;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42102;5505:611;5505:609` | visible | Runs |
| `I5266:42102;5505:613;5505:607` | visible | Configuration |
| `I5266:42102;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42102;4309:20549` | visible | SECURITY |
| `I5266:42102;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42102;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42102;4309:20573` | visible | DEPLOY |
| `I5266:42102;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42102;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42102;5184:28376` | visible | OPERATE |
| `I5266:42102;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42102;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42102;5184:28378` | visible | MANAGE |
| `I5266:42102;4309:20856;4303:7454` | visible | Environments |
| `I5266:42102;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42102;4309:20844;4303:7440` | visible | Audit |
| `I5266:42102;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42102;4309:20869;4303:7470` | visible | Settings |
| `5266:42108` | visible | Pipelines |
| `5266:42111` | visible | Pipeline Runs |
| `5266:42113` | visible | Pipeline Runs |
| `I5266:42114;2:67` | visible | ▶ Run pipeline |
| `5266:42115` | visible | Build, test, and analyze smart contracts with security checks. |
| `I5266:42116;5040:551;5040:494` | visible | Search runs, commits or authors… |
| `I5266:42116;5040:554;5040:497;2:71` | visible | All statuses |
| `I5266:42116;5040:559;5040:497;2:71` | visible | All branches |
| `I5266:42116;5040:564;5040:497;2:71` | visible | Oct 1–31, 2026 |
| `I5266:42118;5040:635` | visible | Run |
| `I5266:42118;5040:636` | visible | Commit |
| `I5266:42118;5040:637` | visible | Branch |
| `I5266:42118;5040:638` | visible | Duration |
| `I5266:42118;5040:639` | visible | Status |
| `I5266:42118;5040:640` | visible | Author · Trigger |
| `I5266:42118;5040:641` | visible | Started |
| `I5266:42119;4963:226` | visible | #131 |
| `I5266:42119;4963:227` | visible | 5d7c0e1 |
| `I5266:42119;4963:228` | visible | main |
| `I5266:42119;4963:229` | visible | — |
| `I5266:42119;4963:230` | visible | ○ Queued |
| `I5266:42119;4963:231` | visible | Daniel Smith · Push |
| `I5266:42119;4963:232` | visible | Oct 27, 2026 10:02 |
| `I5266:42120;4963:235` | visible | #130 |
| `I5266:42120;4963:236` | visible | b74a1d0 |
| `I5266:42120;4963:237` | visible | main |
| `I5266:42120;4963:238` | visible | 3m 44s |
| `I5266:42120;4963:239` | visible | ✕ Policy blocked |
| `I5266:42120;4963:240` | visible | Emily Park · Push |
| `I5266:42120;4963:241` | visible | Oct 27, 2026 09:40 |
| `I5266:42121;4963:226` | visible | #129 |
| `I5266:42121;4963:227` | visible | e7c1d0a |
| `I5266:42121;4963:228` | visible | feature/timeout |
| `I5266:42121;4963:229` | visible | 0m 41s |
| `I5266:42121;4963:230` | visible | ✕ Execution error |
| `I5266:42121;4963:231` | visible | Emily Park · Manual |
| `I5266:42121;4963:232` | visible | Oct 26, 2026 18:20 |
| `I5266:42122;4963:235` | visible | #128 |
| `I5266:42122;4963:236` | visible | a3f9c2e |
| `I5266:42122;4963:237` | visible | main |
| `I5266:42122;4963:238` | visible | 3m 44s |
| `I5266:42122;4963:239` | visible | ✓ Passed |
| `I5266:42122;4963:240` | visible | Daniel Smith · Push |
| `I5266:42122;4963:241` | visible | Oct 26, 2026 14:12 |
| `I5266:42123;4963:226` | visible | #127 |
| `I5266:42123;4963:227` | visible | 98bd4f1 |
| `I5266:42123;4963:228` | visible | main |
| `I5266:42123;4963:229` | visible | 2m 24s |
| `I5266:42123;4963:230` | visible | ✕ Test failed |
| `I5266:42123;4963:231` | visible | Daniel Smith · Push |
| `I5266:42123;4963:232` | visible | Oct 26, 2026 11:48 |
| `I5266:42124;4963:235` | visible | #126 |
| `I5266:42124;4963:236` | visible | 7a1d8f3 |
| `I5266:42124;4963:237` | visible | feature/timeout |
| `I5266:42124;4963:238` | visible | 1m 19s |
| `I5266:42124;4963:239` | visible | ✕ Compile failed |
| `I5266:42124;4963:240` | visible | Emily Park · Manual |
| `I5266:42124;4963:241` | visible | Oct 25, 2026 16:30 |
| `I5266:42125;4963:226` | visible | #125 |
| `I5266:42125;4963:227` | visible | 4d2b9e8 |
| `I5266:42125;4963:228` | visible | main |
| `I5266:42125;4963:229` | visible | 1m 06s |
| `I5266:42125;4963:230` | visible | ○ Cancelled |
| `I5266:42125;4963:231` | visible | Daniel Smith · Manual |
| `I5266:42125;4963:232` | visible | Oct 25, 2026 10:05 |
| `I5266:42126;4963:235` | visible | #124 |
| `I5266:42126;4963:236` | visible | c9f0a31 |
| `I5266:42126;4963:237` | visible | main |
| `I5266:42126;4963:238` | visible | 3m 44s |
| `I5266:42126;4963:239` | visible | ✓ Passed |
| `I5266:42126;4963:240` | visible | Emily Park · Push |
| `I5266:42126;4963:241` | visible | Oct 24, 2026 15:20 |
| `I5266:42127;5040:612` | visible | Showing 1–8 of 8 runs |
| `I5266:42127;5040:614` | visible | Results per page: |
| `I5266:42127;5040:616;2:71` | visible | 15 |
| `I5266:42127;5040:622` | visible | Page 1 of 1 |
| `5266:42128` | visible | Manage pipeline configuration → |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42091;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42091;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42096` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42100;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42102;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42102;5505:613` | Sub / Build (CI) Pipeline / Configuration (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |
| `I5266:42102;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42102;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42102;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42102;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42102;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42102;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42102;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42102;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42102;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42102;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42102;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42102;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42106` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `5266:42114` | ▶ Run pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42129` — 24 · M1 · runStart |
| `5266:42122` | Run #128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42123` | Run #127 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42370` — 29 · M1 · runFailed |
| `5266:42124` | Run #126 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42370` — 29 · M1 · runFailed |
| `5266:42126` | Run #124 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42128` | Manage pipeline configuration → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |

## 24 · M1 · runStart — `5266:42129`

Features: M1.3.F03. State: Manual run input.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42131;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42139` | visible | All Projects |
| `I5266:42140;4840:27605` | visible | ChainOps Team |
| `I5266:42140;4913:154575` | visible | ChainVault |
| `5266:42141` | hidden | ChainOps Team / ChainVault |
| `I5266:42142;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42142;4309:20536` | visible | BUILD |
| `I5266:42142;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42142;5505:611;5505:609` | visible | Runs |
| `I5266:42142;5505:613;5505:607` | visible | Configuration |
| `I5266:42142;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42142;4309:20549` | visible | SECURITY |
| `I5266:42142;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42142;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42142;4309:20573` | visible | DEPLOY |
| `I5266:42142;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42142;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42142;5184:28376` | visible | OPERATE |
| `I5266:42142;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42142;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42142;5184:28378` | visible | MANAGE |
| `I5266:42142;4309:20856;4303:7454` | visible | Environments |
| `I5266:42142;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42142;4309:20844;4303:7440` | visible | Audit |
| `I5266:42142;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42142;4309:20869;4303:7470` | visible | Settings |
| `5266:42148` | visible | Pipelines |
| `5266:42151` | visible | Run pipeline |
| `5266:42153` | visible | Run pipeline |
| `5266:42154` | visible | Choose a branch and commit, then start a run. |
| `5266:42156` | visible | ChainVault · Manual run |
| `5266:42161` | visible | Branch |
| `I5266:42162;2:74` | visible | main                                         ⌄ |
| `5266:42158` | visible | Commit |
| `I5266:42159;2:74` | visible | a3f9c2e · Latest on main  ⌄ |
| `5266:42163` | visible | Checks: Checkout → Build → Test → Slither → Policy → Cleanup |
| `5266:42164` | visible | The run uses this exact commit in an isolated workspace, which is cleaned up afterwards. |
| `I5266:42166;2:71` | visible | Cancel |
| `I5266:42167;2:67` | visible | Start run → |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42131;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42131;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42136` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42140;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42142;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42142;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42142;5505:611` | Sub / Build (CI) Pipeline / Runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42142;5505:613` | Sub / Build (CI) Pipeline / Configuration (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |
| `I5266:42142;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42142;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42142;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42142;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42142;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42142;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42142;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42142;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42142;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42142;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42142;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42142;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42146` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42148` | Breadcrumb / Pipelines (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42166` | Cancel (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42167` | Start run → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42168` — 25 · M1 · running |

## 25 · M1 · running — `5266:42168`

Features: M1.4.F01, M1.4.F02, M1.4.F03, M1.7.F02. State: Running.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42170;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42178` | visible | All Projects |
| `I5266:42179;4840:27605` | visible | ChainOps Team |
| `I5266:42179;4913:154575` | visible | ChainVault |
| `5266:42180` | hidden | ChainOps Team / ChainVault |
| `I5266:42181;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42181;4309:20536` | visible | BUILD |
| `I5266:42181;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42181;5505:611;5505:609` | visible | Runs |
| `I5266:42181;5505:613;5505:607` | visible | Configuration |
| `I5266:42181;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42181;4309:20549` | visible | SECURITY |
| `I5266:42181;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42181;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42181;4309:20573` | visible | DEPLOY |
| `I5266:42181;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42181;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42181;5184:28376` | visible | OPERATE |
| `I5266:42181;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42181;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42181;5184:28378` | visible | MANAGE |
| `I5266:42181;4309:20856;4303:7454` | visible | Environments |
| `I5266:42181;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42181;4309:20844;4303:7440` | visible | Audit |
| `I5266:42181;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42181;4309:20869;4303:7470` | visible | Settings |
| `5266:42187` | visible | Pipelines |
| `5266:42190` | visible | Pipeline Run #128 |
| `5266:42192` | visible | Pipeline Run #128 |
| `I5266:42193;2:71` | visible | Cancel run |
| `5266:42194` | visible | Triggered by push to main · Running |
| `I5266:42195;5096:11027` | visible | COMMIT CONTEXT |
| `I5266:42195;5096:11029` | visible | a3f9c2e |
| `I5266:42195;5096:11030` | visible | main · Push by Daniel Smith |
| `I5266:42195;5096:11033` | visible | Run #128 |
| `I5266:42195;5096:11034` | visible | Oct 26, 14:12 UTC |
| `I5266:42197;5007:251` | visible | Checkout |
| `I5266:42197;5007:252` | visible | Complete |
| `I5266:42197;5007:263` | visible | Build |
| `I5266:42197;5007:264` | visible | In progress |
| `I5266:42197;5007:275` | visible | Test |
| `I5266:42197;5007:276` | visible | Pending |
| `I5266:42197;5007:287` | visible | Slither |
| `I5266:42197;5007:288` | visible | Pending |
| `I5266:42197;5007:299` | visible | Policy |
| `I5266:42197;5007:300` | visible | Pending |
| `5266:42198` | visible | Build in progress |
| `5266:42200` | visible | [INFO] Isolated workspace created for commit a3f9c2e / [INFO] Installing dependencies… / [INFO] Compiling 2 contracts… |
| `5266:42202` | hidden | Prototype state: use the button to advance. |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `5266:42168` | 25 · M1 · running (visible) | {"type": "AFTER_TIMEOUT", "timeout": 2.5} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `I5266:42170;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42170;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42175` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42179;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42181;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42181;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42181;5505:611` | Sub / Build (CI) Pipeline / Runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42181;5505:613` | Sub / Build (CI) Pipeline / Configuration (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |
| `I5266:42181;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42181;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42181;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42181;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42181;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42181;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42181;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42181;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42181;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42181;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42181;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42181;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42185` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42187` | Breadcrumb / Pipelines (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42190` | Breadcrumb / Pipeline Run #128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42193` | Cancel run (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42201` | Show completed result → (hidden) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |

## 26 · M1 · passed — `5266:42203`

Features: M1.4.F01, M1.4.F02, M1.4.F03. State: Passed; approval Pending.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42205;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42213` | visible | All Projects |
| `I5266:42214;4840:27605` | visible | ChainOps Team |
| `I5266:42214;4913:154575` | visible | ChainVault |
| `5266:42215` | hidden | ChainOps Team / ChainVault |
| `I5266:42216;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42216;4309:20536` | visible | BUILD |
| `I5266:42216;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42216;5505:611;5505:609` | visible | Runs |
| `I5266:42216;5505:613;5505:607` | visible | Configuration |
| `I5266:42216;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42216;4309:20549` | visible | SECURITY |
| `I5266:42216;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42216;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42216;4309:20573` | visible | DEPLOY |
| `I5266:42216;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42216;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42216;5184:28376` | visible | OPERATE |
| `I5266:42216;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42216;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42216;5184:28378` | visible | MANAGE |
| `I5266:42216;4309:20856;4303:7454` | visible | Environments |
| `I5266:42216;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42216;4309:20844;4303:7440` | visible | Audit |
| `I5266:42216;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42216;4309:20869;4303:7470` | visible | Settings |
| `5266:42222` | visible | Pipelines |
| `5266:42225` | visible | Pipeline Run #128 |
| `5266:42227` | visible | Pipeline Run #128 |
| `I5266:42228;2:71` | visible | ↻ Re-run |
| `I5548:52321;2:67` | visible | Open in Approvals → |
| `5266:42229` | visible | Passed · Triggered by push to main (webhook d-1045 verified) · Waiting for approval |
| `I5266:42230;5096:11027` | visible | COMMIT CONTEXT |
| `I5266:42230;5096:11029` | visible | a3f9c2e |
| `I5266:42230;5096:11030` | visible | main · Push by Daniel Smith |
| `I5266:42230;5096:11033` | visible | Run #128 |
| `I5266:42230;5096:11034` | visible | Oct 26, 14:12 UTC |
| `I5266:42231;5007:311` | visible | Checkout |
| `I5266:42231;5007:312` | visible | 3s |
| `I5266:42231;5007:322` | visible | Build |
| `I5266:42231;5007:323` | visible | 1m 12s |
| `I5266:42231;5007:333` | visible | Test |
| `I5266:42231;5007:334` | visible | 1m 05s |
| `I5266:42231;5007:344` | visible | Slither |
| `I5266:42231;5007:345` | visible | 48s |
| `I5266:42231;5007:355` | visible | Policy |
| `I5266:42231;5007:356` | visible | 32s |
| `I5266:42233;2:67` | visible | Summary |
| `I5266:42234;2:71` | visible | Build logs |
| `I5266:42235;2:71` | visible | Test logs |
| `I5266:42236;2:71` | visible | Findings |
| `I5266:42237;2:71` | visible | Artifacts |
| `5266:42240` | visible | Run summary |
| `5266:42241` | visible | Passed |
| `I5266:42242;5169:34342` | visible | Commit: a3f9c2e4d91b07c6e2f8a1b35d7c90e4f6a2b118 / Branch: main / Trigger: Push by Daniel Smith / Started: Oct 26, 2026 14:12:04 UTC / Finished: Oct 26, 2026 14:15:48 UTC · 3m 44s / Workspace: Isolated · Cleaned up in 4s / Tools: solc 0.8.26 · Hardhat · Slither 0.10.4 / Tests: 24 passed · 0 failed / Findings: 0 high · 0 medium · 2 low / Outcome: Passed · Policy allowed / Approval: Pending · 1 of 2 |
| `5266:42243` | visible | ← All pipeline runs |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42205;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42205;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42210` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42214;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42216;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42216;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42216;5505:611` | Sub / Build (CI) Pipeline / Runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42216;5505:613` | Sub / Build (CI) Pipeline / Configuration (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |
| `I5266:42216;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42216;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42216;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42216;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42216;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42216;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42216;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42216;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42216;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42216;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42216;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42216;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42220` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42222` | Breadcrumb / Pipelines (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42228` | ↻ Re-run (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42129` — 24 · M1 · runStart |
| `5548:52321` | Open in Approvals → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42231;5007:313` | Stage / Build (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42244` — 27 · M1 · buildLogs |
| `I5266:42231;5007:324` | Stage / Test (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42285` — 28 · M1 · testLogs |
| `I5266:42231;5007:346` | Stage / Policy (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5531:13238` — 36b · M4 · policyDecision |
| `5266:42234` | Build logs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42244` — 27 · M1 · buildLogs |
| `5266:42235` | Test logs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42285` — 28 · M1 · testLogs |
| `5266:42236` | Findings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42486` — 33 · M4 · security |
| `5266:42237` | Artifacts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42326` — 28b · M1 · pipelineArtifacts |
| `5266:42241` | Passed (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42486` — 33 · M4 · security |
| `5266:42243` | ← All pipeline runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |

## 27 · M1 · buildLogs — `5266:42244`

Features: M1.4.F02, M1.4.F03. State: Build log completed.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42246;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42254` | visible | All Projects |
| `I5266:42255;4840:27605` | visible | ChainOps Team |
| `I5266:42255;4913:154575` | visible | ChainVault |
| `5266:42256` | hidden | ChainOps Team / ChainVault |
| `I5266:42257;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42257;4309:20536` | visible | BUILD |
| `I5266:42257;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42257;5505:611;5505:609` | visible | Runs |
| `I5266:42257;5505:613;5505:607` | visible | Configuration |
| `I5266:42257;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42257;4309:20549` | visible | SECURITY |
| `I5266:42257;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42257;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42257;4309:20573` | visible | DEPLOY |
| `I5266:42257;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42257;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42257;5184:28376` | visible | OPERATE |
| `I5266:42257;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42257;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42257;5184:28378` | visible | MANAGE |
| `I5266:42257;4309:20856;4303:7454` | visible | Environments |
| `I5266:42257;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42257;4309:20844;4303:7440` | visible | Audit |
| `I5266:42257;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42257;4309:20869;4303:7470` | visible | Settings |
| `5266:42263` | visible | Pipelines |
| `5266:42266` | visible | Pipeline Run #128 |
| `5266:42268` | visible | Pipeline Run #128 |
| `I5266:42269;2:71` | visible | ↻ Re-run |
| `5266:42270` | visible | Passed · Triggered by push to main |
| `I5266:42271;5096:11027` | visible | COMMIT CONTEXT |
| `I5266:42271;5096:11029` | visible | a3f9c2e |
| `I5266:42271;5096:11030` | visible | main · Push by Daniel Smith |
| `I5266:42271;5096:11033` | visible | Run #128 |
| `I5266:42271;5096:11034` | visible | Oct 26, 14:12 UTC |
| `I5266:42272;5007:311` | visible | Checkout |
| `I5266:42272;5007:312` | visible | 3s |
| `I5266:42272;5007:322` | visible | Build |
| `I5266:42272;5007:323` | visible | 1m 12s |
| `I5266:42272;5007:333` | visible | Test |
| `I5266:42272;5007:334` | visible | 1m 05s |
| `I5266:42272;5007:344` | visible | Slither |
| `I5266:42272;5007:345` | visible | 48s |
| `I5266:42272;5007:355` | visible | Policy |
| `I5266:42272;5007:356` | visible | 32s |
| `I5266:42274;2:71` | visible | Summary |
| `I5266:42275;2:67` | visible | Build logs |
| `I5266:42276;2:71` | visible | Test logs |
| `I5266:42277;2:71` | visible | Findings |
| `I5266:42278;2:71` | visible | Artifacts |
| `5266:42281` | visible | Build logs |
| `5266:42282` | visible | Completed |
| `I5266:42283;5169:34342` | visible | 14:12:07  [INFO] Installing project dependencies… / 14:12:41  [INFO] Using solc 0.8.26 / 14:12:52  [INFO] Compiling Escrow.sol / 14:12:58  [INFO] Compiling MockToken.sol / 14:13:14  [WARN] Escrow.sol:41 unused local variable / 14:13:15  [INFO] Compiled 2 Solidity files successfully / 14:13:18  [INFO] ABI and bytecode artifacts generated / 14:13:19  [INFO] Build completed in 1m 12s |
| `5266:42284` | visible | ← All pipeline runs |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42246;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42246;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42251` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42255;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42257;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42257;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42257;5505:611` | Sub / Build (CI) Pipeline / Runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42257;5505:613` | Sub / Build (CI) Pipeline / Configuration (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |
| `I5266:42257;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42257;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42257;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42257;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42257;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42257;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42257;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42257;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42257;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42257;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42257;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42257;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42261` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42263` | Breadcrumb / Pipelines (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42266` | Breadcrumb / Pipeline Run #128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42269` | ↻ Re-run (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42129` — 24 · M1 · runStart |
| `I5266:42272;5007:302` | Stage / Checkout (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `I5266:42272;5007:324` | Stage / Test (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42285` — 28 · M1 · testLogs |
| `I5266:42272;5007:335` | Stage / Slither (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `I5266:42272;5007:346` | Stage / Policy (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5531:13238` — 36b · M4 · policyDecision |
| `5266:42274` | Summary (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42276` | Test logs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42285` — 28 · M1 · testLogs |
| `5266:42277` | Findings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42486` — 33 · M4 · security |
| `5266:42278` | Artifacts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42326` — 28b · M1 · pipelineArtifacts |
| `5266:42284` | ← All pipeline runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |

## 28 · M1 · testLogs — `5266:42285`

Features: M1.4.F02, M1.4.F03. State: Test log completed.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42287;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42295` | visible | All Projects |
| `I5266:42296;4840:27605` | visible | ChainOps Team |
| `I5266:42296;4913:154575` | visible | ChainVault |
| `5266:42297` | hidden | ChainOps Team / ChainVault |
| `I5266:42298;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42298;4309:20536` | visible | BUILD |
| `I5266:42298;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42298;5505:611;5505:609` | visible | Runs |
| `I5266:42298;5505:613;5505:607` | visible | Configuration |
| `I5266:42298;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42298;4309:20549` | visible | SECURITY |
| `I5266:42298;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42298;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42298;4309:20573` | visible | DEPLOY |
| `I5266:42298;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42298;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42298;5184:28376` | visible | OPERATE |
| `I5266:42298;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42298;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42298;5184:28378` | visible | MANAGE |
| `I5266:42298;4309:20856;4303:7454` | visible | Environments |
| `I5266:42298;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42298;4309:20844;4303:7440` | visible | Audit |
| `I5266:42298;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42298;4309:20869;4303:7470` | visible | Settings |
| `5266:42304` | visible | Pipelines |
| `5266:42307` | visible | Pipeline Run #128 |
| `5266:42309` | visible | Pipeline Run #128 |
| `I5266:42310;2:71` | visible | ↻ Re-run |
| `5266:42311` | visible | Passed · Triggered by push to main |
| `I5266:42312;5096:11027` | visible | COMMIT CONTEXT |
| `I5266:42312;5096:11029` | visible | a3f9c2e |
| `I5266:42312;5096:11030` | visible | main · Push by Daniel Smith |
| `I5266:42312;5096:11033` | visible | Run #128 |
| `I5266:42312;5096:11034` | visible | Oct 26, 14:12 UTC |
| `I5266:42313;5007:311` | visible | Checkout |
| `I5266:42313;5007:312` | visible | 3s |
| `I5266:42313;5007:322` | visible | Build |
| `I5266:42313;5007:323` | visible | 1m 12s |
| `I5266:42313;5007:333` | visible | Test |
| `I5266:42313;5007:334` | visible | 1m 05s |
| `I5266:42313;5007:344` | visible | Slither |
| `I5266:42313;5007:345` | visible | 48s |
| `I5266:42313;5007:355` | visible | Policy |
| `I5266:42313;5007:356` | visible | 32s |
| `I5266:42315;2:71` | visible | Summary |
| `I5266:42316;2:71` | visible | Build logs |
| `I5266:42317;2:67` | visible | Test logs |
| `I5266:42318;2:71` | visible | Findings |
| `I5266:42319;2:71` | visible | Artifacts |
| `5266:42322` | visible | Test logs |
| `5266:42323` | visible | Completed |
| `I5266:42324;5169:34342` | visible | 14:13:19  [INFO] Starting Hardhat tests / 14:13:31  [PASS] Escrow deposits / 14:13:44  [PASS] Escrow release / 14:13:56  [PASS] Arbiter access control / 14:14:08  [PASS] Refund timeout / 14:14:19  [PASS] Constructor validation / 14:14:23  [INFO] 24 passed · 0 failed / 14:14:24  [INFO] Tests completed in 1m 05s |
| `5266:42325` | visible | ← All pipeline runs |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42287;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42287;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42292` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42296;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42298;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42298;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42298;5505:611` | Sub / Build (CI) Pipeline / Runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42298;5505:613` | Sub / Build (CI) Pipeline / Configuration (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |
| `I5266:42298;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42298;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42298;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42298;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42298;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42298;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42298;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42298;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42298;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42298;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42298;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42298;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42302` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42304` | Breadcrumb / Pipelines (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42307` | Breadcrumb / Pipeline Run #128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42310` | ↻ Re-run (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42129` — 24 · M1 · runStart |
| `I5266:42313;5007:302` | Stage / Checkout (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `I5266:42313;5007:313` | Stage / Build (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42244` — 27 · M1 · buildLogs |
| `I5266:42313;5007:335` | Stage / Slither (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `I5266:42313;5007:346` | Stage / Policy (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5531:13238` — 36b · M4 · policyDecision |
| `5266:42315` | Summary (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42316` | Build logs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42244` — 27 · M1 · buildLogs |
| `5266:42318` | Findings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42486` — 33 · M4 · security |
| `5266:42319` | Artifacts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42326` — 28b · M1 · pipelineArtifacts |
| `5266:42325` | ← All pipeline runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |

## 28b · M1 · pipelineArtifacts — `5266:42326`

Features: M1.5.F01, M1.5.F02, M1.4.F02. State: Run artifacts.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42328;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42336` | visible | All Projects |
| `I5266:42337;4840:27605` | visible | ChainOps Team |
| `I5266:42337;4913:154575` | visible | ChainVault |
| `5266:42338` | hidden | ChainOps Team / ChainVault |
| `I5266:42339;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42339;4309:20536` | visible | BUILD |
| `I5266:42339;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42339;5505:611;5505:609` | visible | Runs |
| `I5266:42339;5505:613;5505:607` | visible | Configuration |
| `I5266:42339;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42339;4309:20549` | visible | SECURITY |
| `I5266:42339;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42339;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42339;4309:20573` | visible | DEPLOY |
| `I5266:42339;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42339;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42339;5184:28376` | visible | OPERATE |
| `I5266:42339;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42339;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42339;5184:28378` | visible | MANAGE |
| `I5266:42339;4309:20856;4303:7454` | visible | Environments |
| `I5266:42339;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42339;4309:20844;4303:7440` | visible | Audit |
| `I5266:42339;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42339;4309:20869;4303:7470` | visible | Settings |
| `5266:42345` | visible | Pipelines |
| `5266:42348` | visible | Pipeline Run #128 |
| `5266:42350` | visible | Pipeline Run #128 |
| `I5266:42351;2:71` | visible | ↻ Re-run |
| `5266:42352` | visible | Passed · Triggered by push to main |
| `I5266:42353;5096:11027` | visible | COMMIT CONTEXT |
| `I5266:42353;5096:11029` | visible | a3f9c2e |
| `I5266:42353;5096:11030` | visible | main · Push by Daniel Smith |
| `I5266:42353;5096:11033` | visible | Run #128 |
| `I5266:42353;5096:11034` | visible | Oct 26, 14:12 UTC |
| `I5266:42354;5007:311` | visible | Checkout |
| `I5266:42354;5007:312` | visible | 3s |
| `I5266:42354;5007:322` | visible | Build |
| `I5266:42354;5007:323` | visible | 1m 12s |
| `I5266:42354;5007:333` | visible | Test |
| `I5266:42354;5007:334` | visible | 1m 05s |
| `I5266:42354;5007:344` | visible | Slither |
| `I5266:42354;5007:345` | visible | 48s |
| `I5266:42354;5007:355` | visible | Policy |
| `I5266:42354;5007:356` | visible | 32s |
| `I5266:42356;2:71` | visible | Summary |
| `I5266:42357;2:71` | visible | Build logs |
| `I5266:42358;2:71` | visible | Test logs |
| `I5266:42359;2:71` | visible | Findings |
| `I5266:42360;2:67` | visible | Artifacts |
| `5266:42363` | visible | Pipeline Artifacts |
| `5266:42364` | visible | 2 contract artifacts |
| `I5266:42366;5040:761` | visible | Contract / source |
| `I5266:42366;5040:763` | visible | Compiled JSON |
| `I5266:42366;5040:765` | visible | Compiler |
| `I5266:42366;5040:767` | visible | Validation |
| `I5266:42366;5040:769` | visible | Generated |
| `I5266:42366;5040:771` | visible | Details |
| `I5266:42367;4963:773` | visible | Escrow |
| `I5266:42367;4963:774` | visible | contracts/Escrow.sol |
| `I5266:42367;4963:776` | visible | Escrow.json |
| `I5266:42367;4963:778` | visible | 0.8.26 |
| `I5266:42367;4963:781` | visible | Validated |
| `I5266:42367;4963:783` | visible | Oct 26 |
| `I5266:42367;4963:785` | visible | View record → |
| `I5266:42368;4963:789` | visible | MockToken |
| `I5266:42368;4963:790` | visible | contracts/MockToken.sol |
| `I5266:42368;4963:792` | visible | MockToken.json |
| `I5266:42368;4963:794` | visible | 0.8.26 |
| `I5266:42368;4963:797` | visible | Validated |
| `I5266:42368;4963:799` | visible | Oct 26 |
| `I5266:42368;4963:801` | visible | View record → |
| `5266:42369` | visible | ← All pipeline runs |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42328;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42328;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42333` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42337;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42339;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42339;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42339;5505:611` | Sub / Build (CI) Pipeline / Runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42339;5505:613` | Sub / Build (CI) Pipeline / Configuration (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |
| `I5266:42339;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42339;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42339;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42339;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42339;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42339;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42339;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42339;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42339;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42339;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42339;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42339;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42343` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42345` | Breadcrumb / Pipelines (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42348` | Breadcrumb / Pipeline Run #128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42351` | ↻ Re-run (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42129` — 24 · M1 · runStart |
| `I5266:42354;5007:302` | Stage / Checkout (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `I5266:42354;5007:313` | Stage / Build (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42244` — 27 · M1 · buildLogs |
| `I5266:42354;5007:335` | Stage / Slither (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `I5266:42354;5007:346` | Stage / Policy (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5531:13238` — 36b · M4 · policyDecision |
| `5266:42356` | Summary (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:42357` | Build logs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42244` — 27 · M1 · buildLogs |
| `5266:42358` | Test logs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42285` — 28 · M1 · testLogs |
| `5266:42359` | Findings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42486` — 33 · M4 · security |
| `5266:42367` | Contract artifact / Vault / 128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45881` — 77 · M1 · Build Artifacts — Artifact Summary |
| `I5266:42367;4963:785` | View record → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45881` — 77 · M1 · Build Artifacts — Artifact Summary |
| `5266:42369` | ← All pipeline runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |

## 29 · M1 · runFailed — `5266:42370`

Features: M1.4.F01, M1.4.F02, M1.4.F03. State: Test failed.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42372;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42380` | visible | All Projects |
| `I5266:42381;4840:27605` | visible | ChainOps Team |
| `I5266:42381;4913:154575` | visible | ChainVault |
| `5266:42382` | hidden | ChainOps Team / ChainVault |
| `I5266:42383;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42383;4309:20536` | visible | BUILD |
| `I5266:42383;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42383;5505:611;5505:609` | visible | Runs |
| `I5266:42383;5505:613;5505:607` | visible | Configuration |
| `I5266:42383;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42383;4309:20549` | visible | SECURITY |
| `I5266:42383;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42383;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42383;4309:20573` | visible | DEPLOY |
| `I5266:42383;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42383;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42383;5184:28376` | visible | OPERATE |
| `I5266:42383;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42383;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42383;5184:28378` | visible | MANAGE |
| `I5266:42383;4309:20856;4303:7454` | visible | Environments |
| `I5266:42383;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42383;4309:20844;4303:7440` | visible | Audit |
| `I5266:42383;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42383;4309:20869;4303:7470` | visible | Settings |
| `5266:42389` | visible | Pipelines |
| `5266:42392` | visible | Pipeline Run #127 |
| `5266:42394` | visible | Pipeline Run #127 |
| `I5266:42395;2:71` | visible | ↻ Re-run |
| `5266:42396` | visible | Failed · Tests did not pass |
| `I5266:42397;5096:11027` | visible | COMMIT CONTEXT |
| `I5266:42397;5096:11029` | visible | 98bd4f1 |
| `I5266:42397;5096:11030` | visible | main · Push by Daniel Smith |
| `I5266:42397;5096:11033` | visible | Run #127 |
| `I5266:42397;5096:11034` | visible | Oct 26, 11:48 UTC |
| `I5266:42398;5007:367` | visible | Checkout |
| `I5266:42398;5007:368` | visible | Complete |
| `I5266:42398;5007:378` | visible | Build |
| `I5266:42398;5007:379` | visible | Complete |
| `I5266:42398;5007:389` | visible | Test |
| `I5266:42398;5007:390` | visible | Failed |
| `I5266:42398;5007:401` | visible | Slither |
| `I5266:42398;5007:402` | visible | Not run |
| `I5266:42398;5007:413` | visible | Policy |
| `I5266:42398;5007:414` | visible | Not run |
| `I5344:12707;2:71` | visible | Summary |
| `I5344:12708;2:71` | visible | Build logs |
| `I5344:12709;2:67` | visible | Test logs |
| `5266:42400` | visible | Test stage failed |
| `5266:42401` | visible | [PASS] 23 tests / [FAIL] Escrow refund authorization / Expected revert: Unauthorized() / Received: transaction completed /  / Security and policy stages were not started. Workspace cleaned up. |
| `5266:42402` | visible | ← Back to pipeline runs |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42372;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42372;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42377` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42381;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42383;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42383;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42383;5505:611` | Sub / Build (CI) Pipeline / Runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42383;5505:613` | Sub / Build (CI) Pipeline / Configuration (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42403` — 32 · M1 · ciSettings |
| `I5266:42383;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42383;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42383;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42383;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42383;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42383;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42383;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42383;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42383;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42383;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42383;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42383;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42387` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42389` | Breadcrumb / Pipelines (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42392` | Breadcrumb / Pipeline Run #127 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:42395` | ↻ Re-run (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42129` — 24 · M1 · runStart |
| `5266:42402` | ← Back to pipeline runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |

## 32 · M1 · ciSettings — `5266:42403`

Features: M1.2.F01, M1.2.F02, M1.3.F02. State: Configuration; webhook delivery results.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:42405;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:42413` | visible | All Projects |
| `I5266:42414;4840:27605` | visible | ChainOps Team |
| `I5266:42414;4913:154575` | visible | ChainVault |
| `5266:42415` | hidden | ChainOps Team / ChainVault |
| `I5266:42416;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:42416;4309:20536` | visible | BUILD |
| `I5266:42416;4309:20792;4311:11` | visible | Build (CI) Pipeline |
| `I5266:42416;5505:611;5505:607` | visible | Runs |
| `I5266:42416;5505:613;5505:609` | visible | Configuration |
| `I5266:42416;4408:12406;4414:76` | visible | Artifacts |
| `I5266:42416;4309:20549` | visible | SECURITY |
| `I5266:42416;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:42416;4309:20818;4303:7413` | visible | Approvals |
| `I5266:42416;4309:20573` | visible | DEPLOY |
| `I5266:42416;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:42416;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:42416;5184:28376` | visible | OPERATE |
| `I5266:42416;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:42416;4309:20840;4303:7436` | visible | Alerts |
| `I5266:42416;5184:28378` | visible | MANAGE |
| `I5266:42416;4309:20856;4303:7454` | visible | Environments |
| `I5266:42416;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:42416;4309:20844;4303:7440` | visible | Audit |
| `I5266:42416;4309:20864;4303:7463` | visible | Team Info |
| `I5266:42416;4309:20869;4303:7470` | visible | Settings |
| `5266:42422` | visible | Pipelines |
| `5266:42425` | visible | Pipeline Configuration |
| `5266:42427` | visible | Pipeline Configuration |
| `I5266:42428;2:67` | visible | Save configuration |
| `5266:42429` | visible | Configure the CI pipeline for this project. |
| `5266:42454` | visible | Repository |
| `5266:42456` | visible | Repository |
| `I5266:42457;2:74` | visible | chainops-team/chainvault |
| `5266:42459` | visible | Default branch |
| `I5266:42460;2:74` | visible | main                         ⌄ |
| `5266:42461` | visible | ☑ Push to main    ☑ Manual trigger |
| `5266:42463` | visible | Build & Test |
| `5266:42465` | visible | Build command |
| `I5266:42466;2:74` | visible | npx hardhat compile |
| `5266:42468` | visible | Test command |
| `I5266:42469;2:74` | visible | npx hardhat test |
| `5266:42472` | visible | Security Analysis |
| `5266:42473` | visible | ☑ Enable Slither |
| `5266:42475` | visible | Slither config |
| `I5266:42476;2:74` | visible | slither.config.json |
| `5266:42477` | hidden | Block high-severity findings |
| `5266:42479` | visible | Build environment |
| `5266:42480` | visible | Applies to every pipeline run. Deployment secrets are set per environment. |
| `5344:12699` | visible | Root directory |
| `I5344:12700;2:74` | visible | ./ |
| `5344:12702` | visible | Node version |
| `I5344:12703;2:74` | visible | 20 LTS |
| `5266:42482` | visible | Install command |
| `I5266:42483;2:74` | visible | npm ci |
| `5266:42484` | hidden | PRIVATE_KEY      •••••••••••••••• |
| `5266:42485` | visible | Deployer keys are not available to pipeline runs. |
| `5548:52277` | visible | Recent webhook events |
| `5548:52278` | visible | GitHub sends a webhook on every push. ChainOps verifies the signature and ignores duplicates, so only valid, new deliveries start a run. |
| `I5548:52279;5519:13189` | visible | Delivery |
| `I5548:52279;5519:13190` | visible | Event |
| `I5548:52279;5519:13191` | visible | Commit |
| `I5548:52279;5519:13192` | visible | Branch |
| `I5548:52279;5519:13193` | visible | Received (UTC) |
| `I5548:52279;5519:13194` | visible | Run |
| `I5548:52279;5519:13195` | visible | Result |
| `I5548:52287;5519:13198` | visible | d-1048 |
| `I5548:52287;5519:13199` | visible | push |
| `I5548:52287;5519:13200` | visible | b74a1d0 |
| `I5548:52287;5519:13201` | visible | main |
| `I5548:52287;5519:13202` | visible | Oct 27, 09:40:02 |
| `I5548:52287;5519:13203` | visible | Run #130 → |
| `I5548:52287;5519:13204` | visible | ✓ Accepted |
| `I5548:52295;5519:13206` | visible | d-1047 |
| `I5548:52295;5519:13207` | visible | push |
| `I5548:52295;5519:13208` | visible | b74a1d0 |
| `I5548:52295;5519:13209` | visible | main |
| `I5548:52295;5519:13210` | visible | Oct 27, 09:40:05 |
| `I5548:52295;5519:13211` | visible | No run created |
| `I5548:52295;5519:13212` | visible | ○ Duplicate ignored |
| `I5548:52303;5519:13198` | visible | d-1046 |
| `I5548:52303;5519:13199` | visible | push |
| `I5548:52303;5519:13200` | visible | — |
| `I5548:52303;5519:13201` | visible | — |
| `I5548:52303;5519:13202` | visible | Oct 27, 03:12:44 |
| `I5548:52303;5519:13203` | visible | No run created |
| `I5548:52303;5519:13204` | visible | ✕ Invalid signature |
| `I5548:52311;5519:13206` | visible | d-1045 |
| `I5548:52311;5519:13207` | visible | push |
| `I5548:52311;5519:13208` | visible | a3f9c2e |
| `I5548:52311;5519:13209` | visible | main |
| `I5548:52311;5519:13210` | visible | Oct 26, 14:12:01 |
| `I5548:52311;5519:13211` | visible | Run #128 → |
| `I5548:52311;5519:13212` | visible | ✓ Accepted |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:42405;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:42405;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:42410` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:42414;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:42416;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:42416;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42416;5505:611` | Sub / Build (CI) Pipeline / Runs (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:42416;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:42416;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:42416;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:42416;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:42416;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:42416;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:42416;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:42416;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:42416;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:42416;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:42416;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:42416;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:42422` | Breadcrumb / Pipelines (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5548:52311` | Webhook event / d-1045 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |

## 76 · M1 · Build Artifacts — Project List — `5266:45716`

Features: M1.5.F01, M1.5.F02. State: All artifacts grouped by run.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:45718;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:45726` | visible | All Projects |
| `I5266:45727;4840:27605` | visible | ChainOps Team |
| `I5266:45727;4913:154575` | visible | ChainVault |
| `5266:45728` | hidden | ChainOps Team / ChainVault |
| `I5266:45729;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:45729;4309:20536` | visible | BUILD |
| `I5266:45729;4309:20792;4303:7398` | visible | Build (CI) Pipeline |
| `I5266:45729;4408:12406;4414:83` | visible | Artifacts |
| `I5266:45729;5505:617;5505:607` | visible | Overview |
| `I5266:45729;5505:619;5505:609` | visible | All artifacts |
| `I5266:45729;4309:20549` | visible | SECURITY |
| `I5266:45729;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:45729;4309:20818;4303:7413` | visible | Approvals |
| `I5266:45729;4309:20573` | visible | DEPLOY |
| `I5266:45729;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:45729;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:45729;5184:28376` | visible | OPERATE |
| `I5266:45729;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:45729;4309:20840;4303:7436` | visible | Alerts |
| `I5266:45729;5184:28378` | visible | MANAGE |
| `I5266:45729;4309:20856;4303:7454` | visible | Environments |
| `I5266:45729;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:45729;4309:20844;4303:7440` | visible | Audit |
| `I5266:45729;4309:20864;4303:7463` | visible | Team Info |
| `I5266:45729;4309:20869;4303:7470` | visible | Settings |
| `5266:45735` | visible | Artifacts |
| `5266:45738` | visible | Contract builds |
| `5266:45740` | visible | Build Artifacts |
| `5266:45741` | visible | Compiled contracts grouped by pipeline run. Each record identifies its source and build output. |
| `5266:45744` | visible | Contract artifacts |
| `5266:45745` | visible | 24 |
| `5266:45747` | visible | Validated |
| `5266:45748` | visible | 18 |
| `5266:45750` | visible | Blocked |
| `5266:45751` | visible | 2 |
| `5266:45753` | visible | Pending review |
| `5266:45754` | visible | 4 |
| `5266:45756` | hidden | Source  a3f9c2e     →     Run  #128     →     Contract  Escrow v1.4     →     Network  Sepolia |
| `I5266:45758;5040:551;5040:494` | visible | Search contract, source, JSON or commit… |
| `I5266:45758;5040:554;5040:497;2:71` | visible | All statuses |
| `I5266:45758;5040:559;5040:497;2:71` | visible | All runs |
| `I5266:45758;5040:564;5040:497;2:71` | visible | Grouped by run |
| `I5266:45760;5040:761` | visible | CONTRACT / SOURCE |
| `I5266:45760;5040:763` | visible | COMPILED JSON |
| `I5266:45760;5040:765` | visible | COMPILER |
| `I5266:45760;5040:767` | visible | VALIDATION |
| `I5266:45760;5040:769` | visible | GENERATED |
| `I5266:45760;5040:771` | visible | DETAILS |
| `5266:45762` | visible | RUN #128     •     Commit a3f9c2e     •     Oct 26 |
| `5266:45763` | visible | 2 contract artifacts   • Passed |
| `I5266:45764;2:71` | visible | View run #128 → |
| `I5266:45765;4963:773` | visible | Escrow |
| `I5266:45765;4963:774` | visible | contracts/Escrow.sol |
| `I5266:45765;4963:776` | visible | Escrow.json |
| `I5266:45765;4963:778` | visible | 0.8.26 |
| `I5266:45765;4963:781` | visible | Validated |
| `I5266:45765;4963:783` | visible | Oct 26 |
| `I5266:45765;4963:785` | visible | View record → |
| `I5266:45766;4963:789` | visible | MockToken |
| `I5266:45766;4963:790` | visible | contracts/MockToken.sol |
| `I5266:45766;4963:792` | visible | MockToken.json |
| `I5266:45766;4963:794` | visible | 0.8.26 |
| `I5266:45766;4963:797` | visible | Validated |
| `I5266:45766;4963:799` | visible | Oct 26 |
| `I5266:45766;4963:801` | visible | View record → |
| `5266:45768` | visible | RUN #130     •     Commit b74a1d0     •     Oct 27 |
| `5266:45769` | visible | 1 contract artifact   • Blocked |
| `I5266:45770;4963:773` | visible | Escrow |
| `I5266:45770;4963:774` | visible | contracts/Escrow.sol |
| `I5266:45770;4963:776` | visible | Escrow.json |
| `I5266:45770;4963:778` | visible | 0.8.26 |
| `I5266:45770;4963:781` | visible | Blocked |
| `I5266:45770;4963:783` | visible | Oct 27 |
| `I5266:45770;4963:785` | visible | View record → |
| `5266:45772` | visible | RUN #124     •     Commit c9f0a31     •     Oct 24 |
| `5266:45773` | visible | 1 contract artifact   • Review |
| `I5266:45774;4963:789` | visible | Escrow |
| `I5266:45774;4963:790` | visible | contracts/Escrow.sol |
| `I5266:45774;4963:792` | visible | Escrow.json |
| `I5266:45774;4963:794` | visible | 0.8.26 |
| `I5266:45774;4963:797` | visible | Review needed |
| `I5266:45774;4963:799` | visible | Oct 24 |
| `I5266:45774;4963:801` | visible | View record → |
| `5266:45776` | visible | RUN #122     •     Commit 8d1b73a     •     Oct 22 |
| `5266:45777` | visible | 1 contract artifact   • Passed |
| `I5266:45778;4963:773` | visible | Escrow |
| `I5266:45778;4963:774` | visible | contracts/Escrow.sol · previous build |
| `I5266:45778;4963:776` | visible | Escrow.json |
| `I5266:45778;4963:778` | visible | 0.8.26 |
| `I5266:45778;4963:781` | visible | Validated |
| `I5266:45778;4963:783` | visible | Oct 22 |
| `I5266:45778;4963:785` | visible | View record → |
| `I5266:45779;5040:612` | visible | Showing 1–5 of 24 artifacts |
| `I5266:45779;5040:614` | visible | Results per page: |
| `I5266:45779;5040:616;2:71` | visible | 5 |
| `I5266:45779;5040:622` | visible | Page 1 of 5 |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:45718;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:45718;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:45723` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:45727;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:45729;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:45729;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:45729;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:45729;5505:617` | Sub / Build Artifact / Overview (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:45729;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:45729;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:45729;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:45729;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:45729;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:45729;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:45729;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:45729;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:45729;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:45729;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:45729;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:45733` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:45764` | View pipeline run #128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:45765` | Contract artifact / Vault / 128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45881` — 77 · M1 · Build Artifacts — Artifact Summary |
| `I5266:45765;4963:785` | View record → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45881` — 77 · M1 · Build Artifacts — Artifact Summary |

## 76b · M1 · artifactsDashboard — `5266:45780`

Features: M1.5.F01, M1.5.F02. State: Artifact overview.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:45782;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:45790` | visible | All Projects |
| `I5266:45791;4840:27605` | visible | ChainOps Team |
| `I5266:45791;4913:154575` | visible | ChainVault |
| `5266:45792` | hidden | ChainOps Team / ChainVault |
| `I5266:45793;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:45793;4309:20536` | visible | BUILD |
| `I5266:45793;4309:20792;4303:7398` | visible | Build (CI) Pipeline |
| `I5266:45793;4408:12406;4414:83` | visible | Artifacts |
| `I5266:45793;5505:617;5505:609` | visible | Overview |
| `I5266:45793;5505:619;5505:607` | visible | All artifacts |
| `I5266:45793;4309:20549` | visible | SECURITY |
| `I5266:45793;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:45793;4309:20818;4303:7413` | visible | Approvals |
| `I5266:45793;4309:20573` | visible | DEPLOY |
| `I5266:45793;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:45793;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:45793;5184:28376` | visible | OPERATE |
| `I5266:45793;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:45793;4309:20840;4303:7436` | visible | Alerts |
| `I5266:45793;5184:28378` | visible | MANAGE |
| `I5266:45793;4309:20856;4303:7454` | visible | Environments |
| `I5266:45793;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:45793;4309:20844;4303:7440` | visible | Audit |
| `I5266:45793;4309:20864;4303:7463` | visible | Team Info |
| `I5266:45793;4309:20869;4303:7470` | visible | Settings |
| `5266:45799` | visible | Build |
| `5266:45802` | visible | Artifacts |
| `5266:45804` | visible | Artifacts |
| `5266:45805` | visible | Project-wide view of compiled outputs across runs, including validation status and items that need attention. |
| `5266:45809` | visible | 24 |
| `5266:45810` | visible | Artifacts |
| `5266:45811` | visible | Total compiled outputs |
| `5266:45813` | visible | 18 |
| `5266:45814` | visible | Validated |
| `5266:45815` | visible | Passed validation checks |
| `5266:45817` | visible | 6 |
| `5266:45818` | visible | Require attention |
| `5266:45819` | visible | 4 pending review  ·  2 blocked |
| `5266:45823` | visible | Latest build |
| `5266:45824` | visible | Run #128  ·  Commit a3f9c2e |
| `5266:45827` | visible | Escrow.json |
| `5266:45828` | visible | ✓  Passed |
| `5266:45831` | visible | MockToken.json |
| `5266:45832` | visible | ✓  Passed |
| `5266:45834` | visible | View run #128  → |
| `5266:45836` | visible | Needs attention |
| `5266:45840` | visible | Escrow |
| `5266:45841` | visible | From run #130 |
| `5266:45843` | visible | Blocked |
| `5266:45847` | visible | Escrow |
| `5266:45848` | visible | From run #124 |
| `5266:45850` | visible | Review |
| `5266:45852` | visible | Open artifact list  → |
| `5266:45855` | visible | Recent artifact activity |
| `5266:45856` | visible | View all artifacts  → |
| `5266:45859` | visible | #128 |
| `5266:45860` | visible | Escrow.json |
| `5266:45861` | visible | ✓  Passed |
| `5266:45862` | visible | Oct 26, 2026 |
| `5266:45865` | visible | #128 |
| `5266:45866` | visible | MockToken.json |
| `5266:45867` | visible | ✓  Passed |
| `5266:45868` | visible | Oct 26, 2026 |
| `5266:45871` | visible | #130 |
| `5266:45872` | visible | Escrow |
| `5266:45873` | visible | ⊘  Blocked |
| `5266:45874` | visible | Oct 27, 2026 |
| `5266:45877` | visible | #124 |
| `5266:45878` | visible | Escrow |
| `5266:45879` | visible | ◉  Review |
| `5266:45880` | visible | Oct 24, 2026 |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:45782;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:45782;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:45787` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:45791;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:45793;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:45793;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:45793;5505:619` | Sub / Build Artifact / All artifacts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45716` — 76 · M1 · Build Artifacts — Project List |
| `I5266:45793;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:45793;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:45793;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:45793;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:45793;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:45793;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:45793;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:45793;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:45793;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:45793;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:45793;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:45797` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `5266:45827` | Escrow.json (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45881` — 77 · M1 · Build Artifacts — Artifact Summary |
| `5266:45834` | View run #128 → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:45852` | Open artifact list → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45716` — 76 · M1 · Build Artifacts — Project List |
| `5266:45856` | View all artifacts → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45716` — 76 · M1 · Build Artifacts — Project List |
| `5266:45859` | #128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:45865` | #128 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5266:45871` | #130 (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42370` — 29 · M1 · runFailed |

## 77 · M1 · Build Artifacts — Artifact Summary — `5266:45881`

Features: M1.5.F01, M1.5.F02. State: Artifact detail awaiting run approval.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:45883;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:45891` | visible | All Projects |
| `I5266:45892;4840:27605` | visible | ChainOps Team |
| `I5266:45892;4913:154575` | visible | ChainVault |
| `5266:45893` | hidden | ChainOps Team / ChainVault |
| `I5266:45894;4309:20762;4303:7389` | visible | Dashboard |
| `I5266:45894;4309:20536` | visible | BUILD |
| `I5266:45894;4309:20792;4303:7398` | visible | Build (CI) Pipeline |
| `I5266:45894;4408:12406;4414:83` | visible | Artifacts |
| `I5266:45894;5505:617;5505:607` | visible | Overview |
| `I5266:45894;5505:619;5505:609` | visible | All artifacts |
| `I5266:45894;4309:20549` | visible | SECURITY |
| `I5266:45894;4309:20809;4303:7402` | visible | Security Scans |
| `I5266:45894;4309:20818;4303:7413` | visible | Approvals |
| `I5266:45894;4309:20573` | visible | DEPLOY |
| `I5266:45894;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5266:45894;4309:20827;4303:7422` | visible | Contract Registry |
| `I5266:45894;5184:28376` | visible | OPERATE |
| `I5266:45894;4309:20836;4303:7432` | visible | Monitoring |
| `I5266:45894;4309:20840;4303:7436` | visible | Alerts |
| `I5266:45894;5184:28378` | visible | MANAGE |
| `I5266:45894;4309:20856;4303:7454` | visible | Environments |
| `I5266:45894;4309:20860;4303:7458` | visible | Environment Variables |
| `I5266:45894;4309:20844;4303:7440` | visible | Audit |
| `I5266:45894;4309:20864;4303:7463` | visible | Team Info |
| `I5266:45894;4309:20869;4303:7470` | visible | Settings |
| `5266:45900` | visible | Artifacts |
| `5266:45903` | visible | Run #128 |
| `5266:45906` | visible | Escrow |
| `5266:45908` | visible | Escrow |
| `I5266:45909;2:71` | visible | ← View run |
| `5266:45910` | visible | Build successful · SHA-256 verified · Pipeline run #128 |
| `5266:45915` | visible | Artifact identity & integrity |
| `5266:45916` | visible | Escrow.json     •     Built 26 Oct 2026 |
| `5266:45919` | visible | CONTRACT |
| `5266:45920` | visible | Escrow.sol |
| `5266:45922` | visible | COMMIT SHA |
| `5266:45923` | visible | a3f9c2e |
| `5266:45926` | visible | PIPELINE RUN |
| `5266:45927` | visible | #128 |
| `5266:45929` | visible | COMPILER |
| `5266:45930` | visible | solc 0.8.26 |
| `5266:45933` | hidden | BUILD STATUS |
| `5266:45934` | hidden | Successful |
| `5266:45936` | hidden | INTEGRITY |
| `5266:45937` | hidden | SHA-256 verified |
| `5266:45939` | visible | ARTIFACT FINGERPRINT · SHA-256 |
| `5266:45940` | visible | 0x8a847fe9c1d3…b6e77f02  ·  Verified |
| `5266:45942` | visible | Compiled output & contents |
| `5266:45943` | visible | The JSON holds ABI and bytecode; exports are views derived from this build. |
| `5266:45946` | visible | Escrow.json |
| `5266:45947` | visible | Hardhat artifact: ABI + creation/runtime bytecode |
| `5266:45948` | visible | Open explorer → |
| `5266:45951` | visible | Build-info JSON |
| `5266:45952` | visible | Compiler input, optimizer settings and output |
| `5266:45953` | visible | View metadata → |
| `5266:45956` | visible | ABI / Bytecode views |
| `5266:45957` | visible | Inspect or export fields from Escrow.json |
| `5266:45958` | visible | Explore → |
| `5266:45960` | visible | Validation & security evidence |
| `5266:45961` | visible | Build status and release eligibility are separate decisions. |
| `5266:45963` | visible | Compilation |
| `5266:45964` | visible | Passed · Hardhat |
| `5266:45966` | visible | Automated tests |
| `5266:45967` | visible | 24 passed · 0 failed |
| `5266:45969` | visible | Security analysis |
| `5266:45970` | visible | Slither scan completed |
| `5266:45972` | visible | Project policy |
| `5266:45973` | visible | Passed · no blocking issues |
| `5266:45975` | visible | Audit evidence |
| `5266:45976` | visible | Linked to run #128 |
| `5266:45979` | visible | Deployment eligibility |
| `5266:45980` | hidden | Target environment: Sepolia |
| `5266:45983` | visible | Validated |
| `5266:45985` | visible | Awaiting approval |
| `5266:45986` | visible | This build passed its required checks. It can be deployed once its run is approved in Approvals. |
| `5266:45987` | visible | Deploy the approved compiled bytecode — never silently rebuild at release time. |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:45883;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:45883;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:45888` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:45892;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5266:45894;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5266:45894;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5266:45894;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:45894;5505:617` | Sub / Build Artifact / Overview (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5266:45894;5505:619` | Sub / Build Artifact / All artifacts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45716` — 76 · M1 · Build Artifacts — Project List |
| `I5266:45894;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5266:45894;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5266:45894;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5266:45894;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5266:45894;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5266:45894;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5266:45894;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5266:45894;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5266:45894;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5266:45894;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5266:45894;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:45898` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45716` — 76 · M1 · Build Artifacts — Project List |
| `5266:45900` | Breadcrumb / Artifacts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45716` — 76 · M1 · Build Artifacts — Project List |
| `5266:45909` | ← View run (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42203` — 26 · M1 · passed |
| `5492:12294` | Request deployment → (hidden) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5965:3869` — 46 · M2 · artifact |

## 16 · M5 · environments — `5266:41695`

Features: M1.6.F01, M1.6.F02. State: Two connected environment examples.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:41697;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:41705` | visible | All Projects |
| `I5266:41706;4840:27605` | visible | ChainOps Team |
| `I5266:41706;4913:154575` | visible | ChainVault |
| `5266:41707` | hidden | ChainOps Team / ChainVault |
| `I5579:12925;4309:20762;4303:7389` | visible | Dashboard |
| `I5579:12925;4309:20536` | visible | BUILD |
| `I5579:12925;4309:20792;4303:7398` | visible | Build (CI) Pipeline |
| `I5579:12925;4408:12406;4414:76` | visible | Artifacts |
| `I5579:12925;4309:20549` | visible | SECURITY |
| `I5579:12925;4309:20809;4303:7402` | visible | Security Scans |
| `I5579:12925;4309:20818;4303:7413` | visible | Approvals |
| `I5579:12925;4309:20573` | visible | DEPLOY |
| `I5579:12925;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5579:12925;4309:20827;4303:7422` | visible | Contract Registry |
| `I5579:12925;5184:28376` | visible | OPERATE |
| `I5579:12925;4309:20836;4303:7432` | visible | Monitoring |
| `I5579:12925;4309:20840;4303:7436` | visible | Alerts |
| `I5579:12925;5184:28378` | visible | MANAGE |
| `I5579:12925;4309:20856;4311:85` | visible | Environments |
| `I5579:12925;4309:20860;4303:7458` | visible | Environment Variables |
| `I5579:12925;4309:20844;4303:7440` | visible | Audit |
| `I5579:12925;4309:20864;4303:7463` | visible | Team Info |
| `I5579:12925;4309:20869;4303:7470` | visible | Settings |
| `5266:41714` | visible | Projects |
| `5266:41717` | visible | ChainVault |
| `5266:41720` | visible | Environments |
| `5266:41722` | visible | Environments |
| `I5266:41723;2:67` | visible | + Add environment |
| `5266:41724` | visible | Networks this project can deploy to. Each one has its own RPC connection, deployer account and deployment rules. |
| `5568:12773` | visible | Sepolia Testnet |
| `5568:12774` | visible | Public testnet · Chain ID 11155111 |
| `5568:12775` | visible | ● Connected · checked Oct 27, 10:05 UTC |
| `5568:12778` | visible | NETWORK |
| `5568:12779` | visible | RPC  https://sepolia.infura.io/v3/•••••• |
| `5568:12780` | visible | Explorer  sepolia.etherscan.io |
| `5568:12781` | visible | Latest block 7,842,313 |
| `5568:12783` | visible | DEPLOYER ACCOUNT |
| `5568:12784` | visible | 0x4cD0…D1F0 |
| `5568:12785` | visible | Balance 0.42 SepoliaETH |
| `5568:12786` | visible | Encrypted key · warns below 0.02 ETH |
| `5568:12788` | visible | DEPLOYMENT RULES |
| `5568:12789` | visible | Approved runs only |
| `5568:12790` | visible | 2 block confirmations |
| `5568:12791` | visible | Policy v3 must allow the run |
| `5568:12793` | visible | DEPLOYED HERE |
| `5568:12794` | visible | Escrow v1.4 · 0x3f2a…9c1d |
| `5568:12795` | visible | 3 deployments · 3 watchers |
| `5568:12796` | visible | View in Contract Registry → |
| `I5568:12798;2:71` | visible | Edit |
| `I5568:12800;2:71` | visible | Test connection |
| `I5581:12833;2:71` | visible | Replace key |
| `5568:12805` | visible | Local Hardhat |
| `5568:12806` | visible | Local development network · Chain ID 31337 |
| `5568:12807` | visible | ● Connected · checked Oct 27, 09:58 UTC |
| `5568:12810` | visible | NETWORK |
| `5568:12811` | visible | RPC  http://127.0.0.1:8545 |
| `5568:12812` | visible | Explorer  none (local) |
| `5568:12813` | visible | Resets when the node restarts |
| `5568:12815` | visible | DEPLOYER ACCOUNT |
| `5568:12816` | visible | 0xf39F…2266 |
| `5568:12817` | visible | Balance 10,000 ETH (test) |
| `5568:12818` | visible | Hardhat default account #0 |
| `5568:12820` | visible | DEPLOYMENT RULES |
| `5568:12821` | visible | Any passed run |
| `5568:12822` | visible | 1 block confirmation |
| `5568:12823` | visible | No approval needed |
| `5568:12825` | visible | DEPLOYED HERE |
| `5568:12826` | visible | Escrow · 0x2b6f…7ac4 |
| `5568:12827` | visible | 1 deployment (pending) · no watchers |
| `5568:12828` | visible | View deployments → |
| `I5568:12830;2:71` | visible | Edit |
| `I5568:12832;2:71` | visible | Test connection |
| `I5581:12836;2:71` | visible | Replace key |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:41697;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:41697;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:41702` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:41706;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5579:12925;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5579:12925;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5579:12925;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5579:12925;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5579:12925;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5579:12925;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5579:12925;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5579:12925;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5579:12925;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5579:12925;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5579:12925;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5579:12925;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5579:12925;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5579:12925;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:41712` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `5266:41714` | Breadcrumb / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `5266:41717` | Breadcrumb / ChainVault (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `5266:41720` | Breadcrumb / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:41723` | Add environment (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5569:12758` — 16a · M5 · addEnvironment |
| `5568:12796` | Link · View in Contract Registry → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `5568:12798` | Edit Sepolia Testnet (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5569:12758` — 16a · M5 · addEnvironment |
| `5581:12833` | Replace key (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5569:12758` — 16a · M5 · addEnvironment |
| `5568:12828` | Link · View deployments → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `5568:12830` | Edit Local Hardhat (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5569:12758` — 16a · M5 · addEnvironment |
| `5581:12836` | Replace key (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5569:12758` — 16a · M5 · addEnvironment |

## 17 · M5 · envVars — `5266:41746`

Features: M1.2.F02. State: Build variable list.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:41748;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:41756` | visible | All Projects |
| `I5266:41757;4840:27605` | visible | ChainOps Team |
| `I5266:41757;4913:154575` | visible | ChainVault |
| `5266:41758` | hidden | ChainOps Team / ChainVault |
| `I5579:13031;4309:20762;4303:7389` | visible | Dashboard |
| `I5579:13031;4309:20536` | visible | BUILD |
| `I5579:13031;4309:20792;4303:7398` | visible | Build (CI) Pipeline |
| `I5579:13031;4408:12406;4414:76` | visible | Artifacts |
| `I5579:13031;4309:20549` | visible | SECURITY |
| `I5579:13031;4309:20809;4303:7402` | visible | Security Scans |
| `I5579:13031;4309:20818;4303:7413` | visible | Approvals |
| `I5579:13031;4309:20573` | visible | DEPLOY |
| `I5579:13031;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5579:13031;4309:20827;4303:7422` | visible | Contract Registry |
| `I5579:13031;5184:28376` | visible | OPERATE |
| `I5579:13031;4309:20836;4303:7432` | visible | Monitoring |
| `I5579:13031;4309:20840;4303:7436` | visible | Alerts |
| `I5579:13031;5184:28378` | visible | MANAGE |
| `I5579:13031;4309:20856;4303:7454` | visible | Environments |
| `I5579:13031;4309:20860;4311:91` | visible | Environment Variables |
| `I5579:13031;4309:20844;4303:7440` | visible | Audit |
| `I5579:13031;4309:20864;4303:7463` | visible | Team Info |
| `I5579:13031;4309:20869;4303:7470` | visible | Settings |
| `5266:41765` | visible | Projects |
| `5266:41768` | visible | ChainVault |
| `5266:41771` | visible | Environment Variables |
| `5266:41773` | visible | Environment Variables |
| `I5581:12839;2:67` | visible | + Add variable |
| `5266:41774` | visible | Variables available to pipeline runs (build and test). RPC URLs and deployer keys belong to each environment, not here. |
| `I5581:12842;4963:399` | visible | Name |
| `I5581:12842;4963:400` | visible | Value |
| `I5581:12842;4963:401` | visible | Used by |
| `I5581:12842;4963:402` | visible | Type |
| `I5581:12842;4963:403` | visible | Updated |
| `I5581:12842;4963:404` | visible | Action |
| `I5581:12849;4963:384` | visible | REPORT_GAS |
| `I5581:12849;4963:385` | visible | true |
| `I5581:12849;4963:386` | visible | Test stage |
| `I5581:12849;4963:387` | visible | Plain |
| `I5581:12849;4963:388` | visible | Oct 20, 2026 |
| `I5581:12849;4963:389` | visible | Edit → |
| `I5581:12856;4963:392` | visible | COINMARKETCAP_API_KEY |
| `I5581:12856;4963:393` | visible | •••••••••••• |
| `I5581:12856;4963:394` | visible | Test stage · gas report |
| `I5581:12856;4963:395` | visible | Secret |
| `I5581:12856;4963:396` | visible | Oct 20, 2026 |
| `I5581:12856;4963:397` | visible | Edit → |
| `I5581:12863;4963:384` | visible | SOLC_VERSION |
| `I5581:12863;4963:385` | visible | 0.8.26 |
| `I5581:12863;4963:386` | visible | Build stage |
| `I5581:12863;4963:387` | visible | Plain |
| `I5581:12863;4963:388` | visible | Oct 18, 2026 |
| `I5581:12863;4963:389` | visible | Edit → |
| `5581:12870` | visible | Secret values are masked, never written to logs, and only injected into the isolated run workspace. |
| `5581:12871` | visible | Looking for RPC URLs or deployer keys? Manage them in Environments → |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:41748;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:41748;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5266:41753` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:41757;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5579:13031;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5579:13031;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5579:13031;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5579:13031;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5579:13031;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5579:13031;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5579:13031;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5579:13031;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5579:13031;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5579:13031;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5579:13031;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5579:13031;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5579:13031;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5579:13031;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5266:41765` | Breadcrumb / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `5266:41768` | Breadcrumb / ChainVault (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `5581:12871` | Looking for RPC URLs or deployer keys? Manage them in Environments → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |

## 16a · M5 · addEnvironment — `5569:12758`

Features: M1.6.F01, M1.6.F02, M1.6.F03. State: Populated add-environment form.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5569:12760;4865:27620;4840:27596` | visible | Alex Morgan |
| `5569:12768` | visible | All Projects |
| `I5569:12769;4840:27605` | visible | ChainOps Team |
| `I5569:12769;4913:154575` | visible | ChainVault |
| `5569:12770` | hidden | ChainOps Team / ChainVault |
| `I5579:15906;4309:20762;4303:7389` | visible | Dashboard |
| `I5579:15906;4309:20536` | visible | BUILD |
| `I5579:15906;4309:20792;4303:7398` | visible | Build (CI) Pipeline |
| `I5579:15906;4408:12406;4414:76` | visible | Artifacts |
| `I5579:15906;4309:20549` | visible | SECURITY |
| `I5579:15906;4309:20809;4303:7402` | visible | Security Scans |
| `I5579:15906;4309:20818;4303:7413` | visible | Approvals |
| `I5579:15906;4309:20573` | visible | DEPLOY |
| `I5579:15906;4309:20823;4303:7417` | visible | Release (CD) Pipelines |
| `I5579:15906;4309:20827;4303:7422` | visible | Contract Registry |
| `I5579:15906;5184:28376` | visible | OPERATE |
| `I5579:15906;4309:20836;4303:7432` | visible | Monitoring |
| `I5579:15906;4309:20840;4303:7436` | visible | Alerts |
| `I5579:15906;5184:28378` | visible | MANAGE |
| `I5579:15906;4309:20856;4311:85` | visible | Environments |
| `I5579:15906;4309:20860;4303:7458` | visible | Environment Variables |
| `I5579:15906;4309:20844;4303:7440` | visible | Audit |
| `I5579:15906;4309:20864;4303:7463` | visible | Team Info |
| `I5579:15906;4309:20869;4303:7470` | visible | Settings |
| `5569:12777` | visible | Environments |
| `5569:12780` | visible | Add environment |
| `5569:12784` | visible | Add environment |
| `5569:12785` | visible | Connect a network this project can deploy to. Secrets are encrypted and cannot be viewed again after saving. |
| `I5569:12787;2:67` | visible | Save environment |
| `I5569:12788;2:71` | visible | Cancel |
| `5569:12792` | visible | 1  Basic information |
| `5569:12794` | visible | Name * |
| `I5569:12795;4542:7157` | visible | Sepolia Testnet |
| `5569:12797` | visible | Description |
| `I5569:12798;4542:7157` | visible | Public test network for staging and validation. |
| `5569:12800` | visible | 2  Network |
| `5569:12802` | visible | Network * |
| `I5569:12803;4542:7157` | visible | Sepolia (Ethereum testnet) ⌄ |
| `5569:12957` | visible | RPC URL * |
| `I5569:12960;4542:7157` | visible | https://sepolia.infura.io/v3/•••••••••••• |
| `5569:12964` | visible | Chain ID |
| `I5569:12967;4542:7157` | visible | 11155111 · from network |
| `5569:12970` | visible | Block explorer |
| `I5569:12973;4542:7157` | visible | https://sepolia.etherscan.io |
| `5569:12805` | visible | 3  Deployer account and rules |
| `5569:12807` | visible | Deployer account * |
| `I5569:12808;4542:7157` | visible | ◉  Generate a new deployer account (recommended) |
| `I5581:12827;4542:7157` | visible | ○  Import an existing private key (write-only) |
| `5581:12830` | visible | New address  0x4cD0534C4938247Fa8e1D2c730986f4A9cE2D1F0 |
| `5581:12831` | visible | Fund this address with Sepolia test ETH before the first deployment. ChainOps warns when the balance drops below 0.02 ETH. |
| `5581:12832` | visible | Open Sepolia faucet ↗ |
| `5569:12811` | visible | Block confirmations * |
| `I5569:12812;4542:7157` | visible | 2 |
| `5569:12814` | visible | Who can deploy * |
| `I5569:12815;4542:7157` | visible | Approved runs only ⌄ |
| `5569:12818` | visible | Connection test |
| `5569:12819` | visible | ✓ RPC reachable · chain ID 11155111 matches · latest block 7,842,313 |
| `5569:12820` | visible | Deployer  0x4cD0…D1F0 (generated by ChainOps) / Balance  0.42 SepoliaETH · above the 0.02 ETH warning / Tested  Oct 27, 10:05 UTC |
| `I5569:12975;2:71` | visible | Test connection |
| `5569:12822` | visible | 4  Monitoring |
| `5569:12824` | visible | ☑ Start a watcher for contracts deployed here |
| `5569:12825` | visible | ☐ Also watch contracts added manually |
| `5569:12826` | visible | Watchers check this RPC every 2 seconds. |
| `5569:12828` | visible | 5  Secrets |
| `5569:12829` | visible | RPC URL and private key are encrypted at rest. |
| `5569:12830` | visible | Only the deployment worker uses the key. It never appears in logs or the UI. |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5569:12760;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5569:12760;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `5569:12765` | All projects link (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5569:12769;4913:154577` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46303` — ChainOps / Projects / Popup |
| `I5579:15906;4309:20762` | Nav / Dashboard (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `I5579:15906;4309:20792` | Nav / Build (CI) Pipeline (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42089` — 23 · M1 · runs |
| `I5579:15906;4408:12406` | Nav / Build Artifact (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45780` — 76b · M1 · artifactsDashboard |
| `I5579:15906;4309:20809` | Nav / Security Scans (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42621` — 34 · M4 · SecurityFindingsOverview |
| `I5579:15906;4309:20818` | Nav / Approvals (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43138` — 38 · M4 · approvals |
| `I5579:15906;4309:20823` | Nav / Deployments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43456` — 45 · M2 · deployments |
| `I5579:15906;4309:20827` | Nav / Contract Registry (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44090` — 59 · M2 · registry |
| `I5579:15906;4309:20836` | Nav / Monitoring (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44244` — 62 · M3 · monitor |
| `I5579:15906;4309:20840` | Nav / Alerts (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:44816` — 70 · M3 · alerts |
| `I5579:15906;4309:20856` | Nav / Environments (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `I5579:15906;4309:20860` | Nav / Environment Variables (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41746` — 17 · M5 · envVars |
| `I5579:15906;4309:20844` | Nav / Audit (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:43356` — 43 · M4 · audit |
| `I5579:15906;4309:20864` | Nav / Team Info (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `I5579:15906;4309:20869` | Nav / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45371` — 05 · M5 · projectSettings |
| `5569:12775` | ChainOps / Navigation / BackToParent (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `5569:12777` | Breadcrumb / Operate (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `5569:12787` | Save rule (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |
| `5569:12788` | Cancel (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41695` — 16 · M5 · environments |

## 13 · M5 · projectReview — `5266:41537`

Features: M1.3.F01. State: Review project before creation.

### Observed labels and data

| Node | Effective visibility | Exact text |
|---|---|---|
| `I5266:41539;4865:27620;4840:27596` | visible | Alex Morgan |
| `5266:41542` | hidden | ChainOps Team / Organization |
| `I5266:41543;4951:16001` | visible | Select your Organization |
| `I5266:41543;4951:16003` | visible | ChainOps Team |
| `I5266:41544;4427:57455;4451:75` | visible | Projects |
| `I5266:41544;4427:57486;4427:57365` | visible | People / Roles |
| `I5266:41544;4427:57500;4427:57369` | visible | Integrations |
| `I5266:41544;4427:57514;4427:57373` | visible | Settings |
| `5266:41549` | visible | Build |
| `5266:41552` | visible | Projects |
| `5266:41555` | visible | ChainVault |
| `5266:41558` | visible | Team |
| `5266:41559` | visible | Review project & team |
| `5266:41560` | visible | Step 5 of 5 · Confirm project details and assigned team roles. |
| `I5266:41562;5010:575;5010:308` | visible | ✓ |
| `I5266:41562;5010:575;5010:311` | visible | Project details |
| `I5266:41562;5010:575;5010:312` | visible | Name, description and framework |
| `I5266:41562;5010:584;5010:308` | visible | ✓ |
| `I5266:41562;5010:584;5010:311` | visible | Connect repository |
| `I5266:41562;5010:584;5010:312` | visible | Link your source code |
| `I5266:41562;5010:593;5010:308` | visible | ✓ |
| `I5266:41562;5010:593;5010:311` | visible | Configure pipeline |
| `I5266:41562;5010:593;5010:312` | visible | Set up build and security checks |
| `I5266:41562;5010:602;5010:308` | visible | ✓ |
| `I5266:41562;5010:602;5010:311` | visible | Invite team |
| `I5266:41562;5010:602;5010:312` | visible | Invite members and assign roles |
| `I5266:41562;5010:611;5010:316` | visible | 5 |
| `I5266:41562;5010:611;5010:320` | visible | Review & create |
| `I5266:41562;5010:611;5010:321` | visible | Confirm project and team access |
| `5266:41564` | visible | Ready to create ChainVault |
| `5266:41565` | visible | chainops-team/chainvault · Hardhat · main / Pipeline: Build → Test → Slither → Policy · Push to main |
| `5266:41566` | visible | Project creator · Daniel Smith · Developer |
| `5266:41567` | visible | Invitations to send after project creation |
| `I5266:41569;4969:9007` | visible | Email |
| `I5266:41569;4969:9008` | visible | Project role |
| `I5266:41569;4969:9009` | visible | Status |
| `I5266:41570;4969:8998` | visible | emily@chainops.dev |
| `I5266:41570;4969:8999` | visible | Developer |
| `I5266:41570;4969:9000` | visible | Ready to invite |
| `I5266:41571;4969:9003` | visible | raj@chainops.dev |
| `I5266:41571;4969:9004` | visible | Security Reviewer |
| `I5266:41571;4969:9005` | visible | Ready to invite |
| `I5266:41572;4969:8998` | visible | maya@chainops.dev |
| `I5266:41572;4969:8999` | visible | Operations User |
| `I5266:41572;4969:9000` | visible | Ready to invite |
| `5266:41573` | visible | Each invite is tied to its email and assigned project role. Invitations do not grant workspace-wide administrator access. |
| `I5266:41575;2:71` | visible | ← Back |
| `I5266:41576;2:67` | visible | Create project & send invites → |

### Prototype reactions

| Source | Name | Trigger | Action / destination |
|---|---|---|---|
| `I5266:41539;4865:27620;4840:27588` | Notifications / Unread (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46307` — ChainOps / Notifications / Popup |
| `I5266:41539;4865:27620;4840:27594` | Compact profile (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46302` — ChainOps / Profile / Popup |
| `I5266:41543;4951:16002` | Navproject-Name (visible) | {"type": "ON_CLICK"} | NODE / OVERLAY → `5266:46304` — ChainOps / Organizations / Popup |
| `I5266:41544;4427:57455` | ChainOps / Navigation / Organization / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:41544;4427:57486` | ChainOps / Navigation / Organization / People / Roles (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41361` — 09 · M5 · orgPeople |
| `I5266:41544;4427:57500` | ChainOps / Navigation / Organization / Integrations (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45347` — 04 · M5 · orgIntegrations |
| `I5266:41544;4427:57514` | ChainOps / Navigation / Organization / Settings (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41413` — 10 · M5 · orgSettings |
| `5266:41552` | Breadcrumb / Projects (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `5266:41555` | Breadcrumb / ChainVault (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `5266:41558` | Breadcrumb / Team (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41305` — 07 · M5 · projects |
| `I5266:41562;5010:575;5010:311` | Title (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41447` — 11 · M5 · projectDetails |
| `I5266:41562;5010:584;5010:311` | Title (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42006` — 21 · M1 · repo |
| `I5266:41562;5010:593;5010:311` | Title (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:42048` — 22 · M1 · ciSetup |
| `I5266:41562;5010:602;5010:311` | Title (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41488` — 12 · M5 · team |
| `5266:41575` | ← Back (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41488` — 12 · M5 · team |
| `5266:41576` | Continue to repository → (visible) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41580` — 15 · M5 · dashboard |
| `5266:41578` | Create project & send invites (hidden) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:45295` — 31 · M5 · teamInfo |
| `5266:41579` | Back to team (hidden) | {"type": "ON_CLICK"} | NODE / NAVIGATE → `5266:41488` — 12 · M5 · team |

