pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

contract MarvelHeroNFT is ERC721Enumerable, Ownable {
    using Strings for uint256;

    uint8 public constant TIER_RECRUIT = 0;
    uint8 public constant TIER_HERO = 1;
    uint8 public constant TIER_SUPER_HERO = 2;
    uint8 public constant TIER_LEGENDARY = 3;

    struct HeroType {
        string name;
        string heroClass;
        string origin;
        string element;
        string color;
        uint8 tier;
        uint16 basePower;
        uint256 price;
        bool active;
    }

    struct HeroToken {
        uint8 heroTypeId;
        uint16 powerLevel;
        uint64 mintedAt;
    }

    HeroType[] private _heroTypes;
    mapping(uint256 => HeroToken) private _heroTokens;

    address public minter;
    uint256 public totalMinted;

    event MinterUpdated(address indexed newMinter);
    event HeroTypeAdded(uint256 indexed heroTypeId, string name, uint8 tier, uint256 price);
    event HeroTypeStatusChanged(uint256 indexed heroTypeId, bool active);
    event HeroMinted(address indexed to, uint256 indexed tokenId, uint256 indexed heroTypeId, uint16 powerLevel);

    modifier onlyMinter() {
        require(msg.sender == minter, "MVH: caller is not the minter");
        _;
    }

    modifier validHeroType(uint256 heroTypeId) {
        require(heroTypeId < _heroTypes.length, "MVH: hero type does not exist");
        _;
    }

    constructor(address initialOwner) ERC721("MarvelVerse Heroes", "MVH") Ownable(initialOwner) {
        _addHeroType("Web Ranger", "Agile Scout", "Skyline District", "Kinetic", "#e23636", TIER_RECRUIT, 40, 50 ether);
        _addHeroType("Shield Commander", "Tactician", "Vanguard Academy", "Alloy", "#3a7bff", TIER_HERO, 60, 100 ether);
        _addHeroType("Iron Guardian", "Armored Tech", "Forge Citadel", "Plasma", "#ff5a36", TIER_SUPER_HERO, 75, 200 ether);
        _addHeroType("Gamma Titan", "Brawler", "Radiant Wastes", "Gamma", "#3fd46b", TIER_SUPER_HERO, 75, 200 ether);
        _addHeroType("Thunder Warrior", "Storm Caller", "Sky Realm", "Lightning", "#8fc4ff", TIER_LEGENDARY, 90, 400 ether);
    }

    function setMinter(address newMinter) external onlyOwner {
        require(newMinter != address(0), "MVH: invalid minter");
        minter = newMinter;
        emit MinterUpdated(newMinter);
    }

    function addHeroType(
        string calldata name,
        string calldata heroClass,
        string calldata origin,
        string calldata element,
        string calldata color,
        uint8 tier,
        uint16 basePower,
        uint256 price
    ) external onlyOwner {
        _addHeroType(name, heroClass, origin, element, color, tier, basePower, price);
    }

    function setHeroTypeActive(uint256 heroTypeId, bool active) external onlyOwner validHeroType(heroTypeId) {
        _heroTypes[heroTypeId].active = active;
        emit HeroTypeStatusChanged(heroTypeId, active);
    }

    function _addHeroType(
        string memory name,
        string memory heroClass,
        string memory origin,
        string memory element,
        string memory color,
        uint8 tier,
        uint16 basePower,
        uint256 price
    ) internal {
        require(bytes(name).length > 0, "MVH: empty name");
        require(tier <= TIER_LEGENDARY, "MVH: invalid tier");
        require(basePower > 0 && basePower <= 90, "MVH: invalid base power");
        require(price > 0, "MVH: invalid price");
        _heroTypes.push(HeroType(name, heroClass, origin, element, color, tier, basePower, price, true));
        emit HeroTypeAdded(_heroTypes.length - 1, name, tier, price);
    }

    function mintHero(address to, uint256 heroTypeId)
        external
        onlyMinter
        validHeroType(heroTypeId)
        returns (uint256 tokenId)
    {
        require(to != address(0), "MVH: invalid recipient");
        HeroType storage heroType = _heroTypes[heroTypeId];
        require(heroType.active, "MVH: hero type not active");

        tokenId = ++totalMinted;
        uint16 bonus = uint16(uint256(keccak256(abi.encodePacked(to, tokenId, block.prevrandao, block.timestamp))) % 10);

        _heroTokens[tokenId] = HeroToken(uint8(heroTypeId), heroType.basePower + bonus, uint64(block.timestamp));
        _safeMint(to, tokenId);

        emit HeroMinted(to, tokenId, heroTypeId, heroType.basePower + bonus);
    }

    function heroTypeCount() external view returns (uint256) {
        return _heroTypes.length;
    }

    function getHeroType(uint256 heroTypeId) external view validHeroType(heroTypeId) returns (HeroType memory) {
        return _heroTypes[heroTypeId];
    }

    function getAllHeroTypes() external view returns (HeroType[] memory) {
        return _heroTypes;
    }

    function heroPrice(uint256 heroTypeId) external view validHeroType(heroTypeId) returns (uint256) {
        return _heroTypes[heroTypeId].price;
    }

    function getHeroToken(uint256 tokenId) external view returns (HeroToken memory) {
        _requireOwned(tokenId);
        return _heroTokens[tokenId];
    }

    function tokensOfOwner(address owner) external view returns (uint256[] memory ids) {
        uint256 count = balanceOf(owner);
        ids = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            ids[i] = tokenOfOwnerByIndex(owner, i);
        }
    }

    function tierName(uint8 tier) public pure returns (string memory) {
        if (tier == TIER_RECRUIT) return "Recruit";
        if (tier == TIER_HERO) return "Hero";
        if (tier == TIER_SUPER_HERO) return "Super Hero";
        return "Legendary";
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        HeroToken memory token = _heroTokens[tokenId];
        HeroType memory heroType = _heroTypes[token.heroTypeId];

        string memory image = string.concat(
            "data:image/svg+xml;base64,",
            Base64.encode(bytes(_buildSvg(tokenId, token, heroType)))
        );

        string memory json = string.concat(
            '{"name":"', heroType.name, " #", tokenId.toString(),
            '","description":"An original MarvelVerse hero collectible. Educational project - not affiliated with Marvel/Disney.",',
            '"image":"', image, '",',
            _buildAttributes(token, heroType),
            "}"
        );

        return string.concat("data:application/json;base64,", Base64.encode(bytes(json)));
    }

    function _buildAttributes(HeroToken memory token, HeroType memory heroType) internal pure returns (string memory) {
        return string.concat(
            '"attributes":[',
            '{"trait_type":"Hero Class","value":"', heroType.heroClass, '"},',
            '{"trait_type":"Power Level","display_type":"number","value":', uint256(token.powerLevel).toString(), "},",
            '{"trait_type":"Rarity","value":"', tierName(heroType.tier), '"},',
            '{"trait_type":"Origin","value":"', heroType.origin, '"},',
            '{"trait_type":"Element","value":"', heroType.element, '"}]'
        );
    }

    function _buildSvg(uint256 tokenId, HeroToken memory token, HeroType memory heroType)
        internal
        pure
        returns (string memory)
    {
        string memory c = heroType.color;
        string memory barWidth = ((uint256(token.powerLevel) * 260) / 100).toString();

        string memory header = string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" font-family="Arial,Helvetica,sans-serif">',
            '<defs><radialGradient id="g" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="', c,
            '" stop-opacity="0.35"/><stop offset="1" stop-color="#07080b" stop-opacity="0"/></radialGradient></defs>',
            '<rect width="400" height="500" rx="18" fill="#0b0d12"/>',
            '<rect width="400" height="500" rx="18" fill="url(#g)"/>',
            '<rect x="8" y="8" width="384" height="484" rx="14" fill="none" stroke="', c, '" stroke-width="3"/>',
            '<path d="M8 70 L60 8 M392 430 L340 492" stroke="', c, '" stroke-width="3"/>'
        );

        string memory emblem = string.concat(
            '<g fill="none" stroke="', c, '" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">',
            _emblemPath(token.heroTypeId),
            "</g>"
        );

        string memory footer = string.concat(
            '<text x="200" y="372" fill="#f1f3f6" font-size="28" font-weight="bold" text-anchor="middle" letter-spacing="2">',
            heroType.name, "</text>",
            '<text x="200" y="400" fill="', c, '" font-size="15" text-anchor="middle" letter-spacing="4">',
            tierName(heroType.tier), " / ", heroType.element, "</text>",
            '<rect x="70" y="425" width="260" height="10" rx="5" fill="#1d212b"/>',
            '<rect x="70" y="425" width="', barWidth, '" height="10" rx="5" fill="', c, '"/>',
            '<text x="70" y="458" fill="#9aa3b2" font-size="13">POWER ', uint256(token.powerLevel).toString(), "</text>",
            '<text x="330" y="458" fill="#9aa3b2" font-size="13" text-anchor="end">#', tokenId.toString(), "</text></svg>"
        );

        return string.concat(header, emblem, footer);
    }

    function _emblemPath(uint8 heroTypeId) internal pure returns (string memory) {
        if (heroTypeId == 0) {
            return '<polygon points="200,110 270,150 270,230 200,270 130,230 130,150"/><polygon points="200,150 235,170 235,210 200,230 165,210 165,170"/><path d="M200 110 L200 270 M130 150 L270 230 M270 150 L130 230"/>';
        }
        if (heroTypeId == 1) {
            return '<circle cx="200" cy="190" r="85"/><circle cx="200" cy="190" r="58"/><polygon points="200,148 211,178 243,178 217,197 227,228 200,209 173,228 183,197 157,178 189,178"/>';
        }
        if (heroTypeId == 2) {
            return '<path d="M200 105 L262 130 L270 205 L235 270 L165 270 L130 205 L138 130 Z"/><path d="M155 180 L190 192 M245 180 L210 192"/><path d="M175 240 L225 240"/><circle cx="200" cy="140" r="8"/>';
        }
        if (heroTypeId == 3) {
            return '<polygon points="200,100 280,145 280,235 200,280 120,235 120,145"/><path d="M200 120 L185 175 L215 195 L195 260"/><path d="M150 170 L185 175 M215 195 L255 210"/>';
        }
        return '<circle cx="200" cy="190" r="88"/><path d="M215 112 L165 200 L205 200 L185 270 L240 175 L200 175 Z"/>';
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721Enumerable) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
