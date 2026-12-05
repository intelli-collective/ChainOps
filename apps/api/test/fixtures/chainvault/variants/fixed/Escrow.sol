// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.31;

/// @title Escrow (ChainVault fixture)
/// @notice The depositor funds the escrow; the arbiter releases the funds to the payee or refunds
/// them to the depositor.
/// @dev Test fixture only. Same contract as contracts/Escrow.sol, but release() follows
/// checks-effects-interactions, so Slither does not report the reentrancy finding.
contract Escrow {
    address public immutable arbiter;
    address public immutable depositor;
    address payable public immutable payee;
    bool public settled;

    event Deposited(address indexed from, uint256 amount);
    event Released(address indexed to, uint256 amount);
    event Refunded(address indexed to, uint256 amount);

    error NotArbiter();
    error NotDepositor();
    error AlreadySettled();
    error ZeroAddress();
    error TransferFailed();

    modifier onlyArbiter() {
        if (msg.sender != arbiter) revert NotArbiter();
        _;
    }

    constructor(address arbiter_, address payable payee_) {
        if (arbiter_ == address(0) || payee_ == address(0)) revert ZeroAddress();
        arbiter = arbiter_;
        depositor = msg.sender;
        payee = payee_;
    }

    function deposit() external payable {
        if (msg.sender != depositor) revert NotDepositor();
        if (settled) revert AlreadySettled();
        emit Deposited(msg.sender, msg.value);
    }

    function release() external onlyArbiter {
        if (settled) revert AlreadySettled();
        settled = true;
        uint256 amount = address(this).balance;
        emit Released(payee, amount);
        (bool ok, ) = payee.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function refund() external onlyArbiter {
        if (settled) revert AlreadySettled();
        settled = true;
        uint256 amount = address(this).balance;
        emit Refunded(depositor, amount);
        (bool ok, ) = payable(depositor).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
