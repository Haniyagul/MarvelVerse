pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract MarvelVerseToken is ERC20, Ownable {
    uint256 public constant INITIAL_SUPPLY = 1_000_000 * 10 ** 18;

    event TokenTransferred(address indexed from, address indexed to, uint256 amount, uint256 timestamp);

    constructor(address initialOwner) ERC20("MarvelVerse Token", "MVT") Ownable(initialOwner) {
        require(initialOwner != address(0), "MVT: invalid owner");
        _mint(initialOwner, INITIAL_SUPPLY);
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (from != address(0) && to != address(0)) {
            emit TokenTransferred(from, to, value, block.timestamp);
        }
    }

    function burn(uint256 amount) external {
        require(amount > 0, "MVT: amount must be > 0");
        _burn(msg.sender, amount);
    }
}
