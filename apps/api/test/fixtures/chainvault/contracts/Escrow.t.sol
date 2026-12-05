// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.31;

import {Escrow} from "./Escrow.sol";

/// Subset of the Hardhat/Foundry cheatcodes this test uses (no forge-std, so it runs offline
/// with Hardhat alone).
interface Vm {
    function deal(address account, uint256 newBalance) external;
    function prank(address sender) external;
    function expectRevert(bytes4 revertData) external;
}

contract EscrowTest {
    Vm private constant VM = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    address private constant ARBITER = address(0xA11CE);
    address payable private constant PAYEE = payable(address(0xBEEF));

    Escrow private escrow;

    function setUp() public {
        escrow = new Escrow(ARBITER, PAYEE);
        VM.deal(address(this), 1 ether);
        escrow.deposit{value: 1 ether}();
    }

    function test_ArbiterReleasesToPayee() public {
        VM.prank(ARBITER);
        escrow.release();

        require(PAYEE.balance == 1 ether, "payee not paid");
        require(address(escrow).balance == 0, "escrow not empty");
        require(escrow.settled(), "not settled");
    }

    function test_RevertWhen_NotArbiterReleases() public {
        VM.expectRevert(Escrow.NotArbiter.selector);
        escrow.release();
    }
}
