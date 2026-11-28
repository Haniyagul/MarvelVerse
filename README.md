# MarvelVerse 

MarvelVerse is a superhero-themed blockchain project developed as part of the Blockchain Technology for Business course.

The project is deployed on the Ethereum Sepolia test network. It combines cryptocurrency tokens, NFTs, missions, and a leaderboard in one application.

## Features

- **MVT Tokens:** Users can earn and transfer MarvelVerse tokens.
- **Missions:** Users can complete missions and earn token rewards.
- **Hero NFTs:** Users can mint and collect superhero NFTs.
- **Leaderboard:** Users can view rankings and track progress.
- **Wallet Connection:** Users can connect their MetaMask wallet to the application.

## Technologies Used

- Solidity – Smart contract development
- Hardhat – Smart contract compilation and deployment
- HTML – Website structure
- CSS – Website styling
- JavaScript – Frontend functionality
- Ethers.js – Blockchain interaction
- MetaMask – Wallet connection
- Ethereum Sepolia – Test network

## Smart Contracts

MarvelVerse uses three smart contracts:

| Contract | Purpose |
|---|---|
| MarvelVerseToken.sol | Creates and manages MVT tokens using ERC-20 |
| MarvelHeroNFT.sol | Creates and manages superhero NFTs using ERC-721 |
| MarvelVerse.sol | Handles the main application features, missions, and rewards |

## Deployed Contract Addresses

Network: **Ethereum Sepolia**

| Contract | Address |
|---|---|
| MarvelVerseToken | `0xc4541c2d1FC2c2B1A2d563Deb7fbde68c308a26f` |
| MarvelHeroNFT | `0xEA9890623C8484D1b8284235fb0F9455a5C41375` |
| MarvelVerse | `0x9D3E364A9799AbB8DAbcbF5f7D4605093DA3B2d9` |

## Project Setup

### Requirements

- Node.js
- MetaMask
- VS Code
- Sepolia test ETH

## Deployment

The smart contracts were deployed to the Ethereum Sepolia test network using Hardhat.

To deploy the contracts again, configure your own environment variables in a `.env` file and run:

```bash
npm run deploy:sepolia
```

**Important:** Never upload your `.env` file or share your private key on GitHub.

## Project Structure

```text
MarvelVerse/
│
├── contracts/
│   ├── MarvelVerseToken.sol
│   ├── MarvelHeroNFT.sol
│   └── MarvelVerse.sol
│
├── scripts/
│   └── deploy.js
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── test/
├── deployments/
├── hardhat.config.js
├── package.json
├── .gitignore
└── README.md
```

## Developer

**Name:** Haniya Gul Faraz  
**Roll Number:** 24i-5512

## Disclaimer

MarvelVerse is an independent university project created for educational purposes. It is not affiliated with, endorsed by, or sponsored by Marvel Entertainment or Disney.

MVT tokens and hero NFTs are deployed on the Sepolia test network and have no real-world monetary value.

## License

This project is created for educational purposes.