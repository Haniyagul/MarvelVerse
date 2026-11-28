"use strict";

const CONTRACT_ADDRESSES = {
  MarvelVerseToken: "0xc4541c2d1FC2c2B1A2d563Deb7fbde68c308a26f",
  MarvelVerse: "0x9D3E364A9799AbB8DAbcbF5f7D4605093DA3B2d9",
  MarvelHeroNFT: "0xEA9890623C8484D1b8284235fb0F9455a5C41375",
};
const ACTIVE_NETWORK = "sepolia";

const NETWORKS = {
  sepolia: {
    chainId: 11155111,
    chainIdHex: "0xaa36a7",
    name: "Sepolia",
    label: "Ethereum Sepolia Testnet",
    rpcUrl: "https://ethereum-sepolia-rpc.publicnode.com",
    explorer: "https://sepolia.etherscan.io",
    currency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  },
  localhost: {
    chainId: 31337,
    chainIdHex: "0x7a69",
    name: "Hardhat Local",
    label: "Hardhat Localhost",
    rpcUrl: "http://127.0.0.1:8545",
    explorer: "",
    currency: { name: "Ether", symbol: "ETH", decimals: 18 },
  },
};

let TARGET_NETWORK = NETWORKS[ACTIVE_NETWORK];

const PROJECT_LINKS = {
  github: "https://github.com/Haniyagul/MarvelVerse",
  documentation: "https://github.com/Haniyagul/MarvelVerse#readme",
};

const TOKEN_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event TokenTransferred(address indexed from, address indexed to, uint256 amount, uint256 timestamp)",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error ERC20InvalidReceiver(address receiver)",
];

const MARVELVERSE_ABI = [
  "function missionCount() view returns (uint256)",
  "function getAllMissions() view returns (tuple(string name, string description, uint8 difficulty, uint256 reward, uint256 points, bool active)[])",
  "function getUserMissionStatus(address user) view returns (bool[] completed, bool[] claimed)",
  "function getPlayer(address user) view returns (tuple(uint256 points, uint256 missionsCompleted, uint256 rewardsEarned, uint256 heroesMinted, bool registered))",
  "function getPlayerCount() view returns (uint256)",
  "function getLeaderboard() view returns (tuple(address wallet, uint256 points, uint256 missionsCompleted, uint256 rewardsEarned, uint256 heroesMinted)[])",
  "function rewardPoolBalance() view returns (uint256)",
  "function totalPendingRewards() view returns (uint256)",
  "function completeMission(uint256 missionId)",
  "function claimReward(uint256 missionId)",
  "function mintHero(uint256 heroTypeId) returns (uint256)",
  "event MissionCompleted(address indexed player, uint256 indexed missionId, uint256 reward, uint256 points)",
  "event RewardClaimed(address indexed player, uint256 indexed missionId, uint256 amount)",
  "event HeroMinted(address indexed player, uint256 indexed tokenId, uint256 indexed heroTypeId, uint256 price)",
];

const NFT_ABI = [
  "function totalMinted() view returns (uint256)",
  "function heroTypeCount() view returns (uint256)",
  "function getAllHeroTypes() view returns (tuple(string name, string heroClass, string origin, string element, string color, uint8 tier, uint16 basePower, uint256 price, bool active)[])",
  "function tokensOfOwner(address owner) view returns (uint256[])",
  "function tokenURI(uint256 tokenId) view returns (string)",
  "function balanceOf(address owner) view returns (uint256)",
  "event HeroMinted(address indexed to, uint256 indexed tokenId, uint256 indexed heroTypeId, uint16 powerLevel)",
];

const DEFAULT_MISSIONS = [
  { name: "Stark Protocol", description: "Activate the decentralized defense network.", difficulty: 1, reward: ethers.parseUnits("100", 18), points: 100n, active: true },
  { name: "Web Warrior", description: "Complete the Web3 connectivity challenge.", difficulty: 2, reward: ethers.parseUnits("150", 18), points: 150n, active: true },
  { name: "Gamma Challenge", description: "Survive the high-energy blockchain challenge.", difficulty: 3, reward: ethers.parseUnits("200", 18), points: 200n, active: true },
  { name: "Shield Defense", description: "Protect the MarvelVerse network.", difficulty: 4, reward: ethers.parseUnits("250", 18), points: 250n, active: true },
];

const DEFAULT_HEROES = [
  { name: "Web Ranger", heroClass: "Agile Scout", origin: "Skyline District", element: "Kinetic", color: "#e23636", tier: 0, basePower: 40, price: ethers.parseUnits("50", 18), active: true },
  { name: "Shield Commander", heroClass: "Tactician", origin: "Vanguard Academy", element: "Alloy", color: "#3a7bff", tier: 1, basePower: 60, price: ethers.parseUnits("100", 18), active: true },
  { name: "Iron Guardian", heroClass: "Armored Tech", origin: "Forge Citadel", element: "Plasma", color: "#ff5a36", tier: 2, basePower: 75, price: ethers.parseUnits("200", 18), active: true },
  { name: "Gamma Titan", heroClass: "Brawler", origin: "Radiant Wastes", element: "Gamma", color: "#3fd46b", tier: 2, basePower: 75, price: ethers.parseUnits("200", 18), active: true },
  { name: "Thunder Warrior", heroClass: "Storm Caller", origin: "Sky Realm", element: "Lightning", color: "#8fc4ff", tier: 3, basePower: 90, price: ethers.parseUnits("400", 18), active: true },
];

const state = {
  browserProvider: null,
  fallbackProvider: null,
  signer: null,
  account: null,
  chainId: null,
  read: null,
  write: null,
  missions: DEFAULT_MISSIONS,
  missionStatus: { completed: [], claimed: [] },
  heroTypes: DEFAULT_HEROES,
  balance: 0n,
  txInFlight: false,
  lastMissionAction: null,
  contractsOk: false,
  missionFilter: "all",
  heroFilter: "all",
  heroSort: "default",
};

const DISCONNECTED_KEY = "marvelverse:userDisconnected";
const TIER_NAMES = ["Recruit", "Hero", "Super Hero", "Legendary"];
const DIFFICULTY_NAMES = ["", "Easy", "Medium", "Hard", "Extreme"];
const MISSION_COLORS = ["#e0252b", "#4aa8ff", "#ffd23f", "#d6d2c8"];
const HERO_PORTRAITS = [
  "assets/heroes/web-ranger.jpg",
  "assets/heroes/shield-commander.jpg",
  "assets/heroes/iron-guardian.jpg",
  "assets/heroes/gamma-titan.jpg",
  "assets/heroes/thunder-warrior.jpg",
];
const GUARDIAN_RANKS = [
  { min: 700, name: "Omega", cls: "rank-omega" },
  { min: 450, name: "Commander", cls: "rank-commander" },
  { min: 250, name: "Vanguard", cls: "rank-vanguard" },
  { min: 100, name: "Agent", cls: "rank-agent" },
  { min: 0, name: "Recruit", cls: "rank-recruit" },
];
const getGuardianRank = (points) => {
  const n = Number(points || 0);
  return GUARDIAN_RANKS.find((r) => n >= r.min) || GUARDIAN_RANKS[GUARDIAN_RANKS.length - 1];
};
const KNOWN_CHAINS = {
  1: "Ethereum Mainnet",
  10: "Optimism",
  56: "BNB Chain",
  137: "Polygon",
  8453: "Base",
  17000: "Holesky",
  42161: "Arbitrum One",
  59144: "Linea",
  31337: "Hardhat Local",
  11155111: "Sepolia",
};

const $ = (id) => document.getElementById(id);
const reduceMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function shortAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "";
}

function formatMVT(value, maxDecimals = 2) {
  const n = Number(ethers.formatUnits(value ?? 0n, 18));
  return n.toLocaleString(undefined, { maximumFractionDigits: maxDecimals });
}

function formatCompact(value) {
  const n = Number(ethers.formatUnits(value ?? 0n, 18));
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

const explorerTxUrl = (hash) => (TARGET_NETWORK.explorer ? `${TARGET_NETWORK.explorer}/tx/${hash}` : null);
const explorerAddressUrl = (address) => (TARGET_NETWORK.explorer ? `${TARGET_NETWORK.explorer}/address/${address}` : null);
const chainName = (chainId) => KNOWN_CHAINS[chainId] || `Chain ${chainId}`;
const contractsConfigured = () => Object.values(CONTRACT_ADDRESSES).every((a) => ethers.isAddress(a) && a !== ethers.ZeroAddress);
const isConnected = () => Boolean(state.account);
const isCorrectNetwork = () => state.chainId === TARGET_NETWORK.chainId;

function flash(el) {
  el.classList.remove("updated");
  void el.offsetWidth;
  el.classList.add("updated");
}

function setText(id, text) {
  const el = $(id);
  if (!el || el.textContent === String(text)) return;
  el.textContent = text;
  flash(el);
}

function countUp(id, target) {
  const el = $(id);
  if (!el) return;
  const end = Number(target);
  const start = Number(el.dataset.value || 0);
  if (reduceMotion || !Number.isFinite(end) || start === end) {
    el.textContent = target;
    el.dataset.value = end;
    return;
  }
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min((now - t0) / 700, 1);
    el.textContent = Math.round(start + (end - start) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
    else el.dataset.value = end;
  };
  requestAnimationFrame(step);
}

function setButtonLoading(button, loading, loadingText) {
  if (!button) return;
  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = loadingText || "Processing";
    button.classList.add("is-loading");
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.classList.remove("is-loading");
    button.disabled = false;
  }
}

function decodeTokenURI(uri) {
  const prefix = "data:application/json;base64,";
  if (!uri.startsWith(prefix)) throw new Error("Unsupported token URI");
  const binary = atob(uri.slice(prefix.length));
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    txConsole.notify("info", "Copied", label || text);
  } catch (_) {
    txConsole.notify("error", "Copy failed", "Your browser blocked clipboard access.");
  }
}

const txConsole = {
  create(title, status, message) {
    const item = document.createElement("div");
    item.className = "tx-item";
    item.innerHTML = `
      <button class="tx-close" type="button" aria-label="Dismiss">&times;</button>
      <div class="tx-head"></div>
      <p class="tx-title"></p>
      <p class="tx-msg"></p>
      <a class="tx-hash" target="_blank" rel="noopener" hidden></a>`;
    item.querySelector(".tx-title").textContent = title;
    item.querySelector(".tx-close").addEventListener("click", () => txConsole.remove(item));
    $("txConsole").prepend(item);
    const items = $("txConsole").querySelectorAll(".tx-item");
    if (items.length > 4) txConsole.remove(items[items.length - 1]);
    txConsole.update(item, status, message);
    return item;
  },

  update(item, status, message, hash) {
    const labels = { pending: "Pending", success: "Confirmed", error: "Failed", info: "Notice" };
    item.className = `tx-item ${status}`;
    const head = item.querySelector(".tx-head");
    head.innerHTML = status === "pending" ? '<span class="spinner"></span>' : "";
    head.append(document.createTextNode(labels[status] || status));
    item.querySelector(".tx-msg").textContent = message || "";
    if (hash) {
      const link = item.querySelector(".tx-hash");
      link.hidden = false;
      link.textContent = `Tx: ${hash.slice(0, 18)}…${hash.slice(-8)}`;
      const url = explorerTxUrl(hash);
      if (url) link.href = url;
      else link.removeAttribute("href");
      link.title = hash;
    }
    clearTimeout(item._timer);
    if (status === "success" || status === "info") item._timer = setTimeout(() => txConsole.remove(item), 8000);
    if (status === "error") item._timer = setTimeout(() => txConsole.remove(item), 15000);
  },

  remove(item) {
    if (!item || !item.isConnected) return;
    item.classList.add("leaving");
    setTimeout(() => item.remove(), 300);
  },

  notify(status, title, message) {
    return txConsole.create(title, status, message);
  },
};

const FRIENDLY_REVERTS = [
  ["mission already completed", "You have already completed this mission with this wallet."],
  ["reward already claimed", "You have already claimed this reward."],
  ["complete the mission first", "Complete the mission before claiming its reward."],
  ["reward pool too low", "The reward pool is empty right now. The admin needs to fund it."],
  ["mission is not active", "This mission is currently disabled."],
  ["mission does not exist", "This mission does not exist."],
  ["insufficient MVT balance", "Insufficient MVT balance. Complete missions to earn more MVT."],
  ["approve MVT first", "MVT approval missing. Please approve the spending first."],
  ["hero type not active", "This hero is not available for minting right now."],
  ["hero type does not exist", "This hero does not exist."],
  ["caller is not the minter", "Hero minting is not configured on the NFT contract."],
  ["ERC20InsufficientBalance", "Insufficient MVT balance for this transaction."],
  ["ERC20InsufficientAllowance", "MVT allowance too low. Please approve again."],
  ["ERC20InvalidReceiver", "Invalid recipient address."],
];

function friendlyError(error) {
  const code = error?.code ?? error?.info?.error?.code ?? error?.error?.code;
  const text = [error?.reason, error?.revert?.name, error?.shortMessage, error?.info?.error?.message, error?.message].filter(Boolean).join(" | ");
  if (code === "ACTION_REJECTED" || code === 4001 || /user (rejected|denied)/i.test(text)) return "Transaction rejected in MetaMask. Nothing was sent.";
  if (code === "INSUFFICIENT_FUNDS" || /insufficient funds/i.test(text)) return `Not enough ${TARGET_NETWORK.currency.symbol} to pay the gas fee. Get free Sepolia ETH from a faucet.`;
  if (code === -32002) return "A MetaMask request is already open. Please check the MetaMask window.";
  for (const [needle, message] of FRIENDLY_REVERTS) if (text.includes(needle)) return message;
  if (code === "NETWORK_ERROR" || code === "TIMEOUT" || /failed to fetch|network/i.test(text)) return "Network problem while talking to the blockchain. Please try again.";
  if (code === "CALL_EXCEPTION") return "The smart contract rejected this action.";
  console.error(error);
  return "Something went wrong. Please try again.";
}

function getReadProvider() {
  if (state.browserProvider && isCorrectNetwork()) return state.browserProvider;
  if (!state.fallbackProvider) {
    state.fallbackProvider = new ethers.JsonRpcProvider(TARGET_NETWORK.rpcUrl, TARGET_NETWORK.chainId, { staticNetwork: true });
  }
  return state.fallbackProvider;
}

function buildContracts() {
  const provider = getReadProvider();
  state.read = {
    token: new ethers.Contract(CONTRACT_ADDRESSES.MarvelVerseToken, TOKEN_ABI, provider),
    marvelVerse: new ethers.Contract(CONTRACT_ADDRESSES.MarvelVerse, MARVELVERSE_ABI, provider),
    nft: new ethers.Contract(CONTRACT_ADDRESSES.MarvelHeroNFT, NFT_ABI, provider),
  };
  state.write = state.signer
    ? {
      token: new ethers.Contract(CONTRACT_ADDRESSES.MarvelVerseToken, TOKEN_ABI, state.signer),
      marvelVerse: new ethers.Contract(CONTRACT_ADDRESSES.MarvelVerse, MARVELVERSE_ABI, state.signer),
    }
    : null;
}

async function connectWallet() {
  if (!window.ethereum) {
    txConsole.notify("error", "MetaMask not detected", "Install the MetaMask browser extension (metamask.io), then reload this page.");
    return;
  }
  const buttons = [$("connectBtn"), $("heroConnectBtn"), $("profileConnectBtn")];
  buttons.forEach((b) => b && (b.disabled = true));
  try {
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    if (!accounts || accounts.length === 0) throw new Error("No account returned");
    localStorage.removeItem(DISCONNECTED_KEY);
    await setupWallet(accounts[0]);
    $("connectBtn").classList.add("connect-flash");
    setTimeout(() => $("connectBtn").classList.remove("connect-flash"), 900);
    txConsole.notify(
      isCorrectNetwork() ? "success" : "info",
      "Wallet connected",
      isCorrectNetwork() ? `Welcome, Guardian ${shortAddress(state.account)}.` : `Connected to ${chainName(state.chainId)}. Please switch to ${TARGET_NETWORK.name}.`
    );
  } catch (error) {
    if (error?.code === 4001) txConsole.notify("error", "Connection rejected", "You rejected the wallet connection request.");
    else txConsole.notify("error", "Connection failed", friendlyError(error));
  } finally {
    buttons.forEach((b) => b && (b.disabled = false));
    updateWalletUI();
  }
}

async function setupWallet(account) {
  state.browserProvider = new ethers.BrowserProvider(window.ethereum, "any");
  const network = await state.browserProvider.getNetwork();
  state.chainId = Number(network.chainId);
  if (state.chainId === 31337 && TARGET_NETWORK.chainId !== 31337) {
    TARGET_NETWORK = NETWORKS.localhost;
    state.fallbackProvider = null;
  } else if (state.chainId === 11155111 && TARGET_NETWORK.chainId !== 11155111) {
    TARGET_NETWORK = NETWORKS.sepolia;
    state.fallbackProvider = null;
  }
  state.account = ethers.getAddress(account);
  state.signer = await state.browserProvider.getSigner(state.account);
  buildContracts();
  updateWalletUI();
  await refreshAll();
}

async function disconnectWallet() {
  localStorage.setItem(DISCONNECTED_KEY, "1");
  try {
    await window.ethereum?.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
  } catch (_) { }
  resetWalletState();
  txConsole.notify("info", "Wallet disconnected", "Your wallet UI has been reset.");
}

function resetWalletState() {
  state.browserProvider = null;
  state.signer = null;
  state.account = null;
  state.chainId = null;
  state.balance = 0n;
  state.missionStatus = { completed: [], claimed: [] };
  buildContracts();
  updateWalletUI();
  refreshAll();
}

async function switchToTargetNetwork() {
  if (!window.ethereum) return connectWallet();
  const button = $("switchNetworkBtn");
  setButtonLoading(button, true, "Switching");
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: TARGET_NETWORK.chainIdHex }] });
  } catch (error) {
    const code = error?.code ?? error?.data?.originalError?.code;
    if (code === 4902) {
      try {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: TARGET_NETWORK.chainIdHex,
              chainName: TARGET_NETWORK.label,
              rpcUrls: [TARGET_NETWORK.rpcUrl],
              nativeCurrency: TARGET_NETWORK.currency,
              ...(TARGET_NETWORK.explorer ? { blockExplorerUrls: [TARGET_NETWORK.explorer] } : {}),
            },
          ],
        });
      } catch (addError) {
        txConsole.notify("error", "Could not add network", friendlyError(addError));
      }
    } else if (code === 4001) {
      txConsole.notify("error", "Network switch rejected", `Please switch to ${TARGET_NETWORK.name} to use MarvelVerse.`);
    } else {
      txConsole.notify("error", "Network switch failed", friendlyError(error));
    }
  } finally {
    setButtonLoading(button, false);
  }
}

function registerWalletEvents() {
  if (!window.ethereum?.on) return;
  window.ethereum.on("accountsChanged", async (accounts) => {
    if (!accounts || accounts.length === 0) {
      resetWalletState();
      txConsole.notify("info", "Wallet locked", "MetaMask disconnected or locked.");
    } else if (localStorage.getItem(DISCONNECTED_KEY) !== "1") {
      await setupWallet(accounts[0]);
      txConsole.notify("info", "Account changed", `Now using ${shortAddress(state.account)}.`);
    }
  });
  window.ethereum.on("chainChanged", async () => {
    if (state.account) {
      await setupWallet(state.account);
      txConsole.notify(
        isCorrectNetwork() ? "success" : "info",
        "Network changed",
        isCorrectNetwork() ? `Connected to ${TARGET_NETWORK.name}.` : `${chainName(state.chainId)} is not supported.`
      );
    }
  });
}

async function tryAutoConnect() {
  if (!window.ethereum || localStorage.getItem(DISCONNECTED_KEY) === "1") return false;
  try {
    const accounts = await window.ethereum.request({ method: "eth_accounts" });
    if (accounts && accounts.length > 0) {
      await setupWallet(accounts[0]);
      return true;
    }
  } catch (_) { }
  return false;
}

function updateWalletUI() {
  const connectBtn = $("connectBtn");
  const pill = $("networkPill");
  if (isConnected()) {
    connectBtn.classList.add("connected");
    connectBtn.querySelector(".btn-label").textContent = shortAddress(state.account);
    connectBtn.title = "Click to copy address";
    $("disconnectBtn").hidden = false;
    $("heroConnectBtn").textContent = "Wallet Connected";
    $("heroConnectBtn").disabled = true;
    pill.className = `network-pill ${isCorrectNetwork() ? "ok" : "bad"}`;
    $("networkPillText").textContent = chainName(state.chainId);
  } else {
    connectBtn.classList.remove("connected");
    connectBtn.querySelector(".btn-label").textContent = "CONNECT WALLET";
    connectBtn.title = "";
    $("disconnectBtn").hidden = true;
    $("heroConnectBtn").textContent = "Connect Wallet";
    $("heroConnectBtn").disabled = false;
    pill.className = "network-pill";
    $("networkPillText").textContent = "Not connected";
  }
  updateBanner();
  renderProfileShell();
}

function updateBanner() {
  const banner = $("alertBanner");
  const switchBtn = $("switchNetworkBtn");
  banner.classList.remove("info");
  if (isConnected() && !isCorrectNetwork()) {
    $("alertText").textContent = `Wrong network: you are on ${chainName(state.chainId)}. MarvelVerse runs on ${TARGET_NETWORK.label} (chain ID ${TARGET_NETWORK.chainId}).`;
    switchBtn.textContent = `Switch to ${TARGET_NETWORK.name}`;
    switchBtn.hidden = false;
    banner.hidden = false;
  } else {
    banner.hidden = true;
  }
}

function renderProfileShell() {
  const show = isConnected();
  $("profileLocked").hidden = show;
  $("profileGrid").hidden = !show;
  if (!show) return;
  $("profileAddress").textContent = shortAddress(state.account);
  $("profileAddress").title = state.account;
  const net = $("profileNetwork");
  net.textContent = isCorrectNetwork() ? `● ${TARGET_NETWORK.label}` : `▲ Wrong network (${chainName(state.chainId)})`;
  net.style.color = isCorrectNetwork() ? "var(--green)" : "var(--amber)";
  const hash = ethers.id(state.account.toLowerCase());
  const h1 = parseInt(hash.slice(2, 6), 16) % 360;
  const h2 = (h1 + 40 + (parseInt(hash.slice(6, 8), 16) % 120)) % 360;
  $("profileAvatar").style.background = `conic-gradient(from 45deg, hsl(${h1} 70% 50%) 0 25%, hsl(${h2} 65% 40%) 0 50%, hsl(${h1} 70% 35%) 0 75%, hsl(${h2} 65% 55%) 0)`;
}

function renderDefaultCatalogue() {
  state.missions = DEFAULT_MISSIONS;
  state.heroTypes = DEFAULT_HEROES;
  countUp("statMissions", DEFAULT_MISSIONS.length.toString());
  setText("statSupply", "1M");
  countUp("statHeroes", "0");
  countUp("statGuardians", "0");
  setText("telNetwork", TARGET_NETWORK.name);
  setText("telMissions", `${DEFAULT_MISSIONS.length} / ${DEFAULT_MISSIONS.length}`);
  setText("telPool", "500K MVT");
  $("tokenSymbol").textContent = "MVT";
  $("tokenDecimals").textContent = "18";
  setText("tokenSupply", "1,000,000 MVT");
  setText("rewardPool", "500,000 MVT");
  if ($("poolPct")) $("poolPct").textContent = "100% of 500k baseline";
  if ($("poolBar")) $("poolBar").style.setProperty("--fill", "100%");
  $("tokenBalance").textContent = "0";
  if (isConnected()) {
    setText("profileBalance", "0 MVT");
    setText("profileMissions", `0 / ${DEFAULT_MISSIONS.length}`);
    setText("profileRewards", "0 MVT");
    setText("profilePoints", "0 PTS");
    setText("profileHeroes", "0");
    $("profileBalanceBar").style.setProperty("--fill", "0%");
  }
  renderMissions();
  renderHeroCatalog();
  $("collectionGrid").innerHTML = isConnected()
    ? '<div class="empty-state">No heroes yet. Earn MVT in Mission Control and mint your first hero.</div>'
    : '<div class="empty-state">Connect your wallet to view your heroes.</div>';
  $("leaderboardBody").innerHTML = '<tr><td colspan="6" class="empty-cell">No guardians yet. Complete a mission to claim rank #1.</td></tr>';
  $("leaderboardMeta").textContent = `0 guardians on-chain · ${TARGET_NETWORK.name}`;
}

async function resolveContractDeployment() {
  if (!contractsConfigured()) return false;
  try {
    const code = await getReadProvider().getCode(CONTRACT_ADDRESSES.MarvelVerse);
    if (code && code !== "0x") return true;
  } catch (_) { }
  return false;
}

let refreshPromise = null;

function refreshAll() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    if (!state.read) buildContracts();
    const deployed = await resolveContractDeployment();
    state.contractsOk = deployed;
    updateBanner();
    if (!deployed) {
      renderDefaultCatalogue();
      return;
    }
    await Promise.allSettled([loadStats(), loadTokenInfo(), loadUserData()]);
    renderMissions();
    renderHeroCatalog();
    await Promise.allSettled([loadLeaderboard(), loadOwnedHeroes()]);
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function loadStats() {
  const { marvelVerse, token, nft } = state.read;
  const [missionCount, totalSupply, totalMinted, playerCount, missions, heroTypes] = await Promise.all([
    marvelVerse.missionCount(),
    token.totalSupply(),
    nft.totalMinted(),
    marvelVerse.getPlayerCount(),
    marvelVerse.getAllMissions(),
    nft.getAllHeroTypes(),
  ]);
  state.missions = missions;
  state.heroTypes = heroTypes;
  countUp("statMissions", missionCount.toString());
  setText("statSupply", formatCompact(totalSupply));
  countUp("statHeroes", totalMinted.toString());
  countUp("statGuardians", playerCount.toString());
  setText("telNetwork", TARGET_NETWORK.name);
  const activeCount = missions.filter((m) => m.active).length;
  setText("telMissions", `${activeCount} / ${missions.length}`);
}

async function loadTokenInfo() {
  const { token, marvelVerse } = state.read;
  const [symbol, decimals, totalSupply, pool] = await Promise.all([token.symbol(), token.decimals(), token.totalSupply(), marvelVerse.rewardPoolBalance()]);
  $("tokenSymbol").textContent = symbol;
  $("tokenDecimals").textContent = decimals.toString();
  setText("tokenSupply", `${formatMVT(totalSupply, 0)} ${symbol}`);
  setText("rewardPool", `${formatMVT(pool, 0)} ${symbol}`);
  setText("telPool", `${formatCompact(pool)} ${symbol}`);
  const poolPct = Math.min((Number(ethers.formatUnits(pool, 18)) / 500000) * 100, 100);
  if ($("poolPct")) $("poolPct").textContent = `${poolPct.toFixed(0)}% of 500k baseline`;
  if ($("poolBar")) $("poolBar").style.setProperty("--fill", `${poolPct.toFixed(1)}%`);
}

async function loadUserData() {
  if (!isConnected() || !isCorrectNetwork()) {
    state.balance = 0n;
    state.missionStatus = { completed: [], claimed: [] };
    $("tokenBalance").textContent = isConnected() ? "—" : "0";
    if ($("missionProgressWrap")) $("missionProgressWrap").hidden = true;
    return;
  }
  const { token, marvelVerse, nft } = state.read;
  const [balance, player, status, heroCount] = await Promise.all([
    token.balanceOf(state.account),
    marvelVerse.getPlayer(state.account),
    marvelVerse.getUserMissionStatus(state.account),
    nft.balanceOf(state.account),
  ]);
  state.balance = balance;
  state.missionStatus = { completed: [...status.completed], claimed: [...status.claimed] };
  const totalMissions = state.missions.length || status.completed.length;
  const rank = getGuardianRank(player.points);
  const rankEl = $("profileRank");
  if (rankEl) {
    rankEl.textContent = rank.name;
    rankEl.className = `rank-badge ${rank.cls}`;
  }
  setText("tokenBalance", formatMVT(balance));
  setText("profileBalance", `${formatMVT(balance)} MVT`);
  setText("profileMissions", `${player.missionsCompleted} / ${totalMissions}`);
  setText("profileRewards", `${formatMVT(player.rewardsEarned)} MVT`);
  setText("profilePoints", `${player.points} PTS`);
  setText("profileHeroes", heroCount.toString());
  const fill = Math.min(Number(ethers.formatUnits(balance, 18)) / 1000, 1) * 100;
  $("profileBalanceBar").style.setProperty("--fill", `${fill.toFixed(1)}%`);
}

function missionIcon(index) {
  const icons = [
    '<polygon points="27,4 48,16 48,38 27,50 6,38 6,16"/><circle cx="27" cy="27" r="9"/><path d="M27 4v14M27 36v14M6 16l13 7M35 31l13 7M48 16l-13 7M19 31L6 38"/>',
    '<circle cx="27" cy="27" r="22"/><circle cx="27" cy="27" r="13"/><circle cx="27" cy="27" r="4"/><path d="M27 5v44M5 27h44M11 11l32 32M43 11L11 43"/>',
    '<polygon points="27,4 33,19 49,19 36,29 41,45 27,35 13,45 18,29 5,19 21,19"/><circle cx="27" cy="26" r="5"/>',
    '<path d="M27 4 47 11v15c0 13-9 21-20 25C16 47 7 39 7 26V11Z"/><path d="M27 15v26M17 24h20"/>',
  ];
  return `<svg class="mission-icon" viewBox="0 0 54 54" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" aria-hidden="true">${icons[index % icons.length]}</svg>`;
}

function missionBucket(i) {
  const m = state.missions[i];
  const completed = Boolean(state.missionStatus.completed[i]);
  const claimed = Boolean(state.missionStatus.claimed[i]);
  if (claimed) return "done";
  if (completed) return "claimable";
  return m.active ? "open" : "offline";
}

function renderMissions() {
  const grid = $("missionsGrid");
  if (!state.missions.length) {
    grid.innerHTML = '<div class="empty-state">No missions found on-chain.</div>';
    if ($("missionProgressWrap")) $("missionProgressWrap").hidden = true;
    return;
  }
  const connected = isConnected();
  const rightNetwork = isCorrectNetwork();
  const filter = state.missionFilter;

  const progWrap = $("missionProgressWrap");
  if (progWrap) {
    if (connected && rightNetwork) {
      const doneCount = state.missionStatus.completed.filter(Boolean).length;
      const pct = state.missions.length ? (doneCount / state.missions.length) * 100 : 0;
      progWrap.hidden = false;
      $("missionProgressText").textContent = `${doneCount} / ${state.missions.length} Completed`;
      $("missionProgressBar").style.setProperty("--fill", `${pct.toFixed(0)}%`);
    } else {
      progWrap.hidden = true;
    }
  }

  const html = state.missions
    .map((mission, i) => {
      if (filter !== "all" && connected && missionBucket(i) !== filter) return "";
      const completed = Boolean(state.missionStatus.completed[i]);
      const claimed = Boolean(state.missionStatus.claimed[i]);
      const reward = formatMVT(mission.reward, 0);
      const difficulty = Number(mission.difficulty);

      let chip = '<span class="status-chip available">Available</span>';
      let button = `<button class="btn btn-primary btn-small" data-action="complete" data-id="${i}" type="button">Complete Mission</button>`;
      let cardClass = "";

      if (!mission.active) {
        chip = '<span class="status-chip inactive">Offline</span>';
        button = '<button class="btn btn-ghost btn-small" type="button" disabled>Unavailable</button>';
      } else if (!connected) {
        chip = '<span class="status-chip">Locked</span>';
        button = '<button class="btn btn-outline btn-small" data-action="connect" type="button">Connect to Start</button>';
      } else if (!rightNetwork) {
        chip = '<span class="status-chip inactive">Wrong Network</span>';
        button = `<button class="btn btn-outline btn-small" data-action="switch" type="button">Switch to ${TARGET_NETWORK.name}</button>`;
      } else if (claimed) {
        chip = '<span class="status-chip claimed">Claimed</span>';
        button = '<button class="btn btn-success btn-small" type="button" disabled>Reward Claimed ✓</button>';
        cardClass = "is-claimed";
      } else if (completed) {
        chip = '<span class="status-chip completed">Completed</span>';
        button = `<button class="btn btn-claim btn-small" data-action="claim" data-id="${i}" type="button">Claim ${reward} MVT</button>`;
        cardClass = "is-completed";
      }

      const last = state.lastMissionAction;
      const stamp = last && last.id === i ? `<span class="stamp">${last.type === "claim" ? "REWARD CLAIMED" : "MISSION COMPLETE"}</span>` : "";
      const colorVar = cardClass ? "" : `--mc:${MISSION_COLORS[i % MISSION_COLORS.length]};`;
      const bars = [1, 2, 3, 4].map((n) => `<i class="${n <= difficulty ? "on" : ""}"></i>`).join("");

      return `
        <article class="panel tilt mission-card ${cardClass}" style="--i:${i}; ${colorVar}">
          ${stamp}
          <div class="mission-top">
            ${missionIcon(i)}
            <span class="mission-code">MSN-${String(i + 1).padStart(2, "0")}</span>
          </div>
          <h3>${escapeHtml(mission.name.toUpperCase())}</h3>
          <p class="desc">"${escapeHtml(mission.description)}"</p>
          <div class="mission-meta">
            <div><span class="label">Reward</span><span class="val">${reward} <small>MVT</small></span></div>
            <div>
              <span class="label">Difficulty</span>
              <span class="val">${DIFFICULTY_NAMES[difficulty] || difficulty}</span>
              <div class="difficulty" aria-hidden="true">${bars}</div>
            </div>
          </div>
          <div class="mission-footer">${chip}${button}</div>
        </article>`;
    })
    .join("");

  grid.innerHTML = html || '<div class="empty-state">Nothing here yet. Try another filter.</div>';
  state.lastMissionAction = null;
}

async function handleMissionClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "connect") return connectWallet();
  if (action === "switch") return switchToTargetNetwork();

  const missionId = Number(button.dataset.id);
  const mission = state.missions[missionId];
  if (!mission || !ensureReadyForTx()) return;

  if (action === "complete") {
    return runTransaction({
      title: `Mission: ${mission.name}`,
      button,
      loadingText: "Completing",
      send: () => state.write.marvelVerse.completeMission(missionId),
      successMessage: `Mission complete! +${mission.points} reputation. ${formatMVT(mission.reward, 0)} MVT reward is ready to claim.`,
      beforeRefresh: () => (state.lastMissionAction = { id: missionId, type: "complete" }),
    });
  }

  if (action === "claim") {
    return runTransaction({
      title: `Claim reward: ${mission.name}`,
      button,
      loadingText: "Claiming",
      send: () => state.write.marvelVerse.claimReward(missionId),
      successMessage: `${formatMVT(mission.reward, 0)} MVT has been sent to your wallet.`,
      beforeRefresh: () => (state.lastMissionAction = { id: missionId, type: "claim" }),
    });
  }
}

function ensureReadyForTx() {
  if (!window.ethereum) {
    txConsole.notify("error", "MetaMask not detected", "Install MetaMask to send transactions.");
    return false;
  }
  if (!isConnected()) {
    txConsole.notify("info", "Connect your wallet", "Connect MetaMask first.");
    connectWallet();
    return false;
  }
  if (!isCorrectNetwork()) {
    txConsole.notify("error", "Wrong network", `Switch MetaMask to ${TARGET_NETWORK.name} (chain ID ${TARGET_NETWORK.chainId}).`);
    return false;
  }
  if (!state.contractsOk) {
    txConsole.notify("error", "Contracts not deployed on this network", "Deploy with npx hardhat run scripts/deploy.js --network sepolia (or --network localhost) first.");
    return false;
  }
  if (state.txInFlight) {
    txConsole.notify("info", "Please wait", "Another transaction is still being processed.");
    return false;
  }
  return true;
}

async function runTransaction({ title, send, successMessage, button, loadingText, beforeRefresh, skipRefresh }) {
  state.txInFlight = true;
  const toast = txConsole.create(title, "pending", "Waiting for your confirmation in MetaMask…");
  setButtonLoading(button, true, loadingText || "Confirm in wallet");
  try {
    const tx = await send();
    txConsole.update(toast, "pending", "Transaction pending, waiting for block confirmation…", tx.hash);
    if (button) button.textContent = "Pending";
    const receipt = await tx.wait(1);
    if (!receipt || receipt.status !== 1) throw new Error("Transaction reverted");
    txConsole.update(toast, "success", successMessage || "Transaction confirmed.", receipt.hash);
    state.txInFlight = false;
    setButtonLoading(button, false);
    if (beforeRefresh) beforeRefresh(receipt);
    if (!skipRefresh) await refreshAll();
    return receipt;
  } catch (error) {
    txConsole.update(toast, "error", friendlyError(error), error?.receipt?.hash || error?.transactionHash);
    state.txInFlight = false;
    setButtonLoading(button, false);
    return null;
  }
}

function setTransferHint(message, type = "") {
  const hint = $("transferHint");
  hint.textContent = message;
  hint.className = `form-hint ${type}`;
}

async function handleTransfer(event) {
  event.preventDefault();
  const recipientInput = $("recipientInput");
  const amountInput = $("amountInput");
  recipientInput.classList.remove("invalid");
  amountInput.classList.remove("invalid");

  if (!ensureReadyForTx()) return;

  const recipient = recipientInput.value.trim();
  if (!ethers.isAddress(recipient)) {
    recipientInput.classList.add("invalid");
    return setTransferHint("Please enter a valid Ethereum address (0x… 42 characters).", "error");
  }
  if (recipient.toLowerCase() === ethers.ZeroAddress) {
    recipientInput.classList.add("invalid");
    return setTransferHint("Cannot send tokens to the zero address.", "error");
  }
  if (recipient.toLowerCase() === state.account.toLowerCase()) {
    recipientInput.classList.add("invalid");
    return setTransferHint("You cannot send MVT to your own wallet.", "error");
  }

  let amount;
  try {
    amount = ethers.parseUnits(amountInput.value.trim() || "0", 18);
  } catch (_) {
    amountInput.classList.add("invalid");
    return setTransferHint("Invalid amount (max 18 decimal places).", "error");
  }
  if (amount <= 0n) {
    amountInput.classList.add("invalid");
    return setTransferHint("Amount must be greater than 0.", "error");
  }

  const balance = await state.read.token.balanceOf(state.account);
  if (amount > balance) {
    amountInput.classList.add("invalid");
    return setTransferHint(`Insufficient MVT balance. You have ${formatMVT(balance)} MVT.`, "error");
  }

  setTransferHint(`Sending ${formatMVT(amount, 4)} MVT to ${shortAddress(recipient)}…`);
  const receipt = await runTransaction({
    title: `Transfer ${formatMVT(amount, 4)} MVT`,
    button: $("transferBtn"),
    loadingText: "Sending",
    send: () => state.write.token.transfer(ethers.getAddress(recipient), amount),
    successMessage: `${formatMVT(amount, 4)} MVT delivered to ${shortAddress(recipient)}.`,
  });
  if (receipt) {
    setTransferHint(`Success! Transfer confirmed in block ${receipt.blockNumber}.`, "success");
    amountInput.value = "";
  } else {
    setTransferHint("Transfer not completed. See the transaction console for details.", "error");
  }
}

async function addTokenToWallet() {
  if (!window.ethereum) return txConsole.notify("error", "MetaMask not detected", "Install MetaMask first.");
  if (!contractsConfigured()) return txConsole.notify("error", "Not deployed", "Deploy the contracts first.");
  try {
    await window.ethereum.request({
      method: "wallet_watchAsset",
      params: { type: "ERC20", options: { address: CONTRACT_ADDRESSES.MarvelVerseToken, symbol: "MVT", decimals: 18 } },
    });
  } catch (error) {
    txConsole.notify("error", "Could not add token", friendlyError(error));
  }
}

function heroEmblem(typeId) {
  const emblems = [
    '<polygon points="200,110 270,150 270,230 200,270 130,230 130,150"/><polygon points="200,150 235,170 235,210 200,230 165,210 165,170"/><path d="M200 110 L200 270 M130 150 L270 230 M270 150 L130 230"/>',
    '<circle cx="200" cy="190" r="85"/><circle cx="200" cy="190" r="58"/><polygon points="200,148 211,178 243,178 217,197 227,228 200,209 173,228 183,197 157,178 189,178"/>',
    '<path d="M200 105 L262 130 L270 205 L235 270 L165 270 L130 205 L138 130 Z"/><path d="M155 180 L190 192 M245 180 L210 192"/><path d="M175 240 L225 240"/><circle cx="200" cy="140" r="8"/>',
    '<polygon points="200,100 280,145 280,235 200,280 120,235 120,145"/><path d="M200 120 L185 175 L215 195 L195 260"/><path d="M150 170 L185 175 M215 195 L255 210"/>',
    '<circle cx="200" cy="190" r="88"/><path d="M215 112 L165 200 L205 200 L185 270 L240 175 L200 175 Z"/>',
  ];
  return emblems[typeId] ?? emblems[4];
}

function heroArtSvg(typeId, color) {
  const gid = `hg${typeId}`;
  const c = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : "#e0252b";
  return `
    <svg viewBox="0 0 400 500" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="${gid}" cx="50%" cy="38%" r="60%">
          <stop offset="0" stop-color="${c}" stop-opacity=".38"/>
          <stop offset="1" stop-color="#0d0d10" stop-opacity="0"/>
        </radialGradient>
        <pattern id="${gid}d" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#ffffff" opacity=".07"/></pattern>
      </defs>
      <rect width="400" height="500" fill="#121216"/>
      <rect width="400" height="500" fill="url(#${gid}d)"/>
      <rect width="400" height="500" fill="url(#${gid})"/>
      <path d="M0 380 L400 330 L400 500 L0 500 Z" fill="${c}" opacity=".1"/>
      <g fill="none" stroke="${c}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">${heroEmblem(typeId)}</g>
      <g stroke="${c}" stroke-width="2" opacity=".5"><path d="M30 40 H80 M30 40 V90 M370 460 H320 M370 460 V410"/></g>
    </svg>`;
}

function heroOrder() {
  let list = state.heroTypes.map((hero, i) => ({ hero, i }));
  if (state.heroFilter === "afford") {
    list = list.filter(({ hero }) => hero.active && state.balance >= hero.price);
  } else if (state.heroFilter.startsWith("tier:")) {
    const tier = Number(state.heroFilter.split(":")[1]);
    list = list.filter(({ hero }) => Number(hero.tier) === tier);
  }
  const sorts = {
    "price-asc": (a, b) => (a.hero.price > b.hero.price ? 1 : a.hero.price < b.hero.price ? -1 : 0),
    "price-desc": (a, b) => (a.hero.price < b.hero.price ? 1 : a.hero.price > b.hero.price ? -1 : 0),
    power: (a, b) => Number(b.hero.basePower) - Number(a.hero.basePower),
  };
  if (sorts[state.heroSort]) list.sort(sorts[state.heroSort]);
  return list;
}

function heroCardMedia(typeId, name, color) {
  const portrait = HERO_PORTRAITS[typeId];
  if (!portrait) return heroArtSvg(typeId, color);
  return `
    <img class="hero-portrait" src="${portrait}" alt="${escapeHtml(name)} portrait"
      onerror="this.nextElementSibling.hidden=false; this.remove();" />
    <div class="hero-svg-fallback" hidden>${heroArtSvg(typeId, color)}</div>`;
}

function renderHeroCatalog() {
  const grid = $("heroesGrid");
  if (!state.heroTypes.length) {
    grid.innerHTML = '<div class="empty-state">No heroes found on-chain.</div>';
    return;
  }
  const ready = isConnected() && isCorrectNetwork();
  const list = heroOrder();
  if (!list.length) {
    grid.innerHTML = '<div class="empty-state">No heroes match this filter yet. Try another filter or earn more MVT.</div>';
    return;
  }
  grid.innerHTML = list
    .map(({ hero, i }, pos) => {
      const tier = TIER_NAMES[Number(hero.tier)] || "Hero";
      const base = Number(hero.basePower);
      const price = formatMVT(hero.price, 0);
      const affordable = state.balance >= hero.price;
      let button;
      if (!hero.active) button = '<button class="btn btn-ghost btn-small btn-block" type="button" disabled>Unavailable</button>';
      else if (!isConnected()) button = '<button class="btn btn-outline btn-small btn-block" data-action="connect" type="button">Connect to Mint</button>';
      else if (!ready) button = '<button class="btn btn-outline btn-small btn-block" data-action="switch" type="button">Switch Network</button>';
      else if (!affordable) button = `<button class="btn btn-ghost btn-small btn-block" data-action="mint" data-id="${i}" type="button" title="You need ${price} MVT">Need ${price} MVT</button>`;
      else button = `<button class="btn btn-primary btn-small btn-block" data-action="mint" data-id="${i}" type="button">Mint Hero</button>`;

      return `
        <article class="panel tilt hero-card" style="--i:${pos}; --hc:${escapeHtml(hero.color)}">
          <div class="card-sheen" aria-hidden="true"></div>
          <div class="hero-art">
            <span class="tier-badge">${tier}</span>
            ${heroCardMedia(i, hero.name, hero.color)}
            <span class="art-hud tl" aria-hidden="true"></span>
            <span class="art-hud br" aria-hidden="true"></span>
          </div>
          <div class="hero-body">
            <h3>${escapeHtml(hero.name)}</h3>
            <span class="hero-class">${escapeHtml(hero.heroClass)}</span>
            <div class="power-meter">
              <div class="row"><span>POWER LEVEL</span><span>${base}–${base + 9}</span></div>
              <div class="energy-bar"><span style="--fill:${Math.min(base + 5, 100)}%"></span></div>
            </div>
            <ul class="hero-attrs">
              <li><span>Rarity</span><span>${tier}</span></li>
              <li><span>Origin</span><span>${escapeHtml(hero.origin)}</span></li>
              <li><span>Element</span><span>${escapeHtml(hero.element)}</span></li>
            </ul>
            <div class="hero-price">${price} <small>MVT</small></div>
            ${button}
          </div>
        </article>`;
    })
    .join("");
}

async function handleHeroClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "connect") return connectWallet();
  if (action === "switch") return switchToTargetNetwork();
  if (action === "mint") return mintHero(Number(button.dataset.id), button);
}

async function mintHero(heroTypeId, button) {
  const hero = state.heroTypes[heroTypeId];
  if (!hero || !ensureReadyForTx()) return;

  const { token } = state.read;
  const price = hero.price;
  const [balance, allowance] = await Promise.all([token.balanceOf(state.account), token.allowance(state.account, CONTRACT_ADDRESSES.MarvelVerse)]);

  if (balance < price) {
    txConsole.notify("error", "Insufficient MVT balance", `${hero.name} costs ${formatMVT(price, 0)} MVT but you have ${formatMVT(balance)} MVT. Complete missions to earn more.`);
    return;
  }

  if (allowance < price) {
    const approved = await runTransaction({
      title: `Step 1/2 · Approve ${formatMVT(price, 0)} MVT`,
      button,
      loadingText: "Approving",
      send: () => token.connect(state.signer).approve(CONTRACT_ADDRESSES.MarvelVerse, price),
      successMessage: "MVT spending approved. Now confirm the mint transaction.",
      skipRefresh: true,
    });
    if (!approved) return;
  }

  const receipt = await runTransaction({
    title: `${allowance < price ? "Step 2/2 · " : ""}Mint ${hero.name}`,
    button,
    loadingText: "Minting",
    send: () => state.write.marvelVerse.mintHero(heroTypeId),
    successMessage: `${hero.name} has joined your collection!`,
  });
  if (!receipt) return;

  let tokenId = null;
  for (const log of receipt.logs) {
    try {
      const parsed = state.write.marvelVerse.interface.parseLog(log);
      if (parsed && parsed.name === "HeroMinted") tokenId = parsed.args.tokenId;
    } catch (_) { }
  }
  if (tokenId !== null) await showHeroReveal(tokenId, receipt.hash);
}

async function showHeroReveal(tokenId, txHash) {
  try {
    const meta = decodeTokenURI(await state.read.nft.tokenURI(tokenId));
    $("revealTitle").textContent = meta.name;
    $("revealArt").innerHTML = "";
    const img = new Image();
    img.src = meta.image;
    img.alt = meta.name;
    $("revealArt").append(img);
    $("revealAttrs").innerHTML = meta.attributes.map((a) => `<div><span>${escapeHtml(a.trait_type)}</span><strong>${escapeHtml(a.value)}</strong></div>`).join("");
    const link = $("revealTxLink");
    const url = explorerTxUrl(txHash);
    link.hidden = !url;
    if (url) link.href = url;
    openModal();
  } catch (error) {
    console.error(error);
  }
}

async function loadOwnedHeroes() {
  const grid = $("collectionGrid");
  if (!isConnected()) {
    grid.innerHTML = '<div class="empty-state">Connect your wallet to view your heroes.</div>';
    $("myHeroesCount").textContent = "";
    return;
  }
  if (!isCorrectNetwork()) {
    grid.innerHTML = `<div class="empty-state">Switch to ${TARGET_NETWORK.name} to view your heroes.</div>`;
    return;
  }
  const ids = await state.read.nft.tokensOfOwner(state.account);
  $("myHeroesCount").textContent = `${ids.length} hero${ids.length === 1 ? "" : "es"} owned`;
  if (ids.length === 0) {
    grid.innerHTML = '<div class="empty-state">No heroes yet. Earn MVT in Mission Control and mint your first hero.</div>';
    return;
  }
  const latest = [...ids].reverse().slice(0, 24);
  const metas = await Promise.all(
    latest.map(async (id) => {
      try {
        return { id, meta: decodeTokenURI(await state.read.nft.tokenURI(id)) };
      } catch (_) {
        return null;
      }
    })
  );
  grid.innerHTML = metas
    .filter(Boolean)
    .map(({ id, meta }, i) => {
      const attr = (name) => meta.attributes.find((a) => a.trait_type === name)?.value ?? "—";
      return `
        <article class="panel tilt owned-card" style="--i:${i}">
          <img src="${meta.image}" alt="${escapeHtml(meta.name)}" loading="lazy" />
          <div class="owned-body">
            <strong>${escapeHtml(meta.name)}</strong>
            <span class="muted">#${id} · PWR ${escapeHtml(attr("Power Level"))} · ${escapeHtml(attr("Rarity"))}</span>
          </div>
        </article>`;
    })
    .join("");
}

async function loadLeaderboard() {
  const entries = await state.read.marvelVerse.getLeaderboard();
  const rows = entries
    .map((e) => ({ wallet: e.wallet, points: e.points, missions: e.missionsCompleted, rewards: e.rewardsEarned, heroes: e.heroesMinted }))
    .sort((a, b) => (b.points === a.points ? (b.rewards > a.rewards ? 1 : -1) : b.points > a.points ? 1 : -1))
    .slice(0, 10);

  const body = $("leaderboardBody");
  if (rows.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="empty-cell">No guardians yet. Complete a mission to claim rank #1.</td></tr>';
  } else {
    body.innerHTML = rows
      .map((row, i) => {
        const isMe = state.account && row.wallet.toLowerCase() === state.account.toLowerCase();
        const url = explorerAddressUrl(row.wallet);
        const wallet = url
          ? `<a class="mono" href="${url}" target="_blank" rel="noopener" title="${row.wallet}">${shortAddress(row.wallet)}</a>`
          : `<span class="mono" title="${row.wallet}">${shortAddress(row.wallet)}</span>`;
        const gr = getGuardianRank(row.points);
        const rowClass = [isMe ? "is-me" : "", i < 3 ? `top-${i + 1}` : ""].filter(Boolean).join(" ");
        return `
          <tr class="${rowClass}" style="--i:${i}">
            <td><span class="rank ${i < 3 ? `r${i + 1}` : ""}">${i + 1}</span></td>
            <td><div class="board-wallet">${wallet}<span class="rank-tag ${gr.cls}">${gr.name}</span>${isMe ? '<span class="you-tag">YOU</span>' : ""}</div></td>
            <td><span class="points">${row.points}</span></td>
            <td>${row.missions}</td>
            <td>${formatMVT(row.rewards)} MVT</td>
            <td>${row.heroes}</td>
          </tr>`;
      })
      .join("");
  }
  $("leaderboardMeta").textContent = `${entries.length} guardian${entries.length === 1 ? "" : "s"} on-chain · updated ${new Date().toLocaleTimeString()}`;
}

function openModal() {
  const modal = $("revealModal");
  modal.hidden = false;
  modal.querySelector(".modal-close").focus();
}

function closeModal() {
  $("revealModal").hidden = true;
}

function setupNavigation() {
  const toggle = $("navToggle");
  const links = $("navLinks");
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  links.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => {
      links.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    })
  );
  const navMap = new Map([...links.querySelectorAll("a")].map((a) => [a.getAttribute("href").slice(1), a]));
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting && navMap.has(entry.target.id)) {
          navMap.forEach((a) => a.classList.remove("active"));
          navMap.get(entry.target.id).classList.add("active");
        }
      }),
    { rootMargin: "-45% 0px -50% 0px" }
  );
  navMap.forEach((_, id) => $(id) && observer.observe($(id)));

  const bar = $("scrollProgress");
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(window.scrollY / max, 1) : 0})`;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

function setupScrollReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      }),
    { threshold: 0.12 }
  );
  items.forEach((el) => observer.observe(el));
}

function setupTilt() {
  if (reduceMotion || !window.matchMedia("(hover: hover)").matches) return;
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest?.(".tilt");
    if (!card) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    card.style.setProperty("--ry", `${((px - 0.5) * 7).toFixed(2)}deg`);
    card.style.setProperty("--rx", `${((0.5 - py) * 7).toFixed(2)}deg`);
    card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
  });
  document.addEventListener("pointerout", (e) => {
    const card = e.target.closest?.(".tilt");
    if (card && !card.contains(e.relatedTarget)) {
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    }
  });
}

function setupFilters() {
  $("missionFilter").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    state.missionFilter = chip.dataset.filter;
    $("missionFilter").querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === chip));
    renderMissions();
  });
  $("heroFilter").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    state.heroFilter = chip.dataset.filter;
    $("heroFilter").querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === chip));
    renderHeroCatalog();
  });
  $("heroSort").addEventListener("change", (e) => {
    state.heroSort = e.target.value;
    renderHeroCatalog();
  });
}

function setupFooterLinks() {
  $("githubLink").href = PROJECT_LINKS.github;
  $("docsLink").href = PROJECT_LINKS.documentation;
  const contractUrl = contractsConfigured() ? explorerAddressUrl(CONTRACT_ADDRESSES.MarvelVerse) : null;
  $("contractLink").href = contractUrl || "#token";
  if (!contractUrl) $("contractLink").removeAttribute("target");

  const tokenLink = $("tokenContractLink");
  if (contractsConfigured()) {
    tokenLink.textContent = shortAddress(CONTRACT_ADDRESSES.MarvelVerseToken);
    tokenLink.title = CONTRACT_ADDRESSES.MarvelVerseToken;
    const url = explorerAddressUrl(CONTRACT_ADDRESSES.MarvelVerseToken);
    if (url) tokenLink.href = url;
    else tokenLink.removeAttribute("href");
  } else {
    tokenLink.textContent = "Not deployed";
    tokenLink.removeAttribute("href");
  }
}

function bindEvents() {
  $("connectBtn").addEventListener("click", () => (isConnected() ? copyText(state.account, state.account) : connectWallet()));
  $("heroConnectBtn").addEventListener("click", connectWallet);
  $("profileConnectBtn").addEventListener("click", connectWallet);
  $("disconnectBtn").addEventListener("click", disconnectWallet);
  $("switchNetworkBtn").addEventListener("click", switchToTargetNetwork);
  $("missionsGrid").addEventListener("click", handleMissionClick);
  $("heroesGrid").addEventListener("click", handleHeroClick);
  $("transferForm").addEventListener("submit", handleTransfer);
  $("addTokenBtn").addEventListener("click", addTokenToWallet);
  $("copyContractBtn").addEventListener("click", () => contractsConfigured() && copyText(CONTRACT_ADDRESSES.MarvelVerseToken, "Token contract address copied"));
  $("copyAddressBtn")?.addEventListener("click", () => state.account && copyText(state.account, "Wallet address copied"));
  $("profileAddress").addEventListener("click", () => state.account && copyText(state.account, "Wallet address copied"));
  $("amountPresets")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-preset]");
    if (!chip) return;
    const val = chip.dataset.preset;
    if (val === "max") {
      if (state.balance > 0n) $("amountInput").value = ethers.formatUnits(state.balance, 18);
    } else {
      $("amountInput").value = val;
    }
    $("amountInput").focus();
  });
  $("refreshBoardBtn").addEventListener("click", async () => {
    const btn = $("refreshBoardBtn");
    setButtonLoading(btn, true, "Refreshing");
    await refreshAll();
    setButtonLoading(btn, false);
  });
  $("maxBtn").addEventListener("click", () => {
    if (state.balance > 0n) $("amountInput").value = ethers.formatUnits(state.balance, 18);
  });
  $("revealModal").addEventListener("click", (e) => e.target.closest("[data-close]") && closeModal());
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeModal());
}

async function init() {
  if (typeof ethers === "undefined") {
    document.body.insertAdjacentHTML(
      "afterbegin",
      '<p style="background:#e0252b;color:#fff;padding:10px;text-align:center;margin:0">ethers.js failed to load (assets/vendor/ethers.umd.min.js).</p>'
    );
    return;
  }
  setupNavigation();
  setupScrollReveal();
  setupTilt();
  setupFilters();
  setupFooterLinks();
  bindEvents();
  registerWalletEvents();
  buildContracts();
  renderDefaultCatalogue();
  updateWalletUI();

  const restored = await tryAutoConnect();
  if (!restored) await refreshAll();

  setInterval(() => {
    if (!document.hidden && !state.txInFlight) refreshAll();
  }, 30000);
}

document.addEventListener("DOMContentLoaded", init);
