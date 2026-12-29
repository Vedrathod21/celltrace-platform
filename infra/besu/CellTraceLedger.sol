// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

/**
 * @title CellTraceLedger
 * @notice On-chain anchoring contract for Hyperledger Besu QBFT deployments.
 *         Stores manifest Merkle roots, custodian Ed25519 public-key digests,
 *         and custody event commitments without placing PII or raw BMS data on-chain.
 */
contract CellTraceLedger {
    enum Role {
        None,
        OEM,
        Carrier,
        Recycler,
        Regulator,
        Admin
    }

    struct ManifestAnchor {
        bytes32 merkleRoot;
        bytes32 manifestHash;
        bytes32 zkVerifierKeyHash;
        uint32 batteryCount;
        uint64 anchoredAt;
        address anchoredBy;
        bytes2 originJurisdiction;
        bytes2 destJurisdiction;
    }

    address public admin;
    mapping(address => Role) public roles;
    mapping(address => bytes32) public ed25519KeyDigests;
    mapping(bytes32 => ManifestAnchor) public anchors;
    mapping(bytes32 => bool) public usedProofNonces;

    event RoleAssigned(address indexed account, Role role);
    event Ed25519KeyRegistered(address indexed account, bytes32 keyDigest);
    event ManifestAnchored(
        bytes32 indexed manifestId,
        bytes32 indexed merkleRoot,
        uint32 batteryCount,
        address indexed anchoredBy,
        bytes2 originJurisdiction,
        bytes2 destJurisdiction
    );
    event CustodyTransferred(
        bytes32 indexed manifestId,
        bytes32 indexed proofNonce,
        address indexed fromParty,
        address toParty,
        bytes32 eventHash,
        uint64 timestamp
    );

    error Unauthorized();
    error InvalidInput();
    error AlreadyAnchored();
    error ReplayDetected();

    modifier onlyAdmin() {
        if (msg.sender != admin && roles[msg.sender] != Role.Admin) {
            revert Unauthorized();
        }
        _;
    }

    modifier onlyCustodyParticipant() {
        Role r = roles[msg.sender];
        if (
            msg.sender != admin &&
            r != Role.OEM &&
            r != Role.Carrier &&
            r != Role.Recycler &&
            r != Role.Admin
        ) {
            revert Unauthorized();
        }
        _;
    }

    constructor() {
        admin = msg.sender;
        roles[msg.sender] = Role.Admin;
        emit RoleAssigned(msg.sender, Role.Admin);
    }

    function assignRole(address account, Role role) external onlyAdmin {
        if (account == address(0)) revert InvalidInput();
        roles[account] = role;
        emit RoleAssigned(account, role);
    }

    function registerEd25519Key(bytes32 keyDigest) external onlyCustodyParticipant {
        if (keyDigest == bytes32(0)) revert InvalidInput();
        ed25519KeyDigests[msg.sender] = keyDigest;
        emit Ed25519KeyRegistered(msg.sender, keyDigest);
    }

    function anchorManifest(
        bytes32 manifestId,
        bytes32 merkleRoot,
        bytes32 manifestHash,
        bytes32 zkVerifierKeyHash,
        uint32 batteryCount,
        bytes2 originJurisdiction,
        bytes2 destJurisdiction
    ) external onlyCustodyParticipant {
        if (
            manifestId == bytes32(0) ||
            merkleRoot == bytes32(0) ||
            manifestHash == bytes32(0) ||
            batteryCount == 0
        ) {
            revert InvalidInput();
        }
        if (anchors[manifestId].anchoredAt != 0) {
            revert AlreadyAnchored();
        }

        anchors[manifestId] = ManifestAnchor({
            merkleRoot: merkleRoot,
            manifestHash: manifestHash,
            zkVerifierKeyHash: zkVerifierKeyHash,
            batteryCount: batteryCount,
            anchoredAt: uint64(block.timestamp),
            anchoredBy: msg.sender,
            originJurisdiction: originJurisdiction,
            destJurisdiction: destJurisdiction
        });

        emit ManifestAnchored(
            manifestId,
            merkleRoot,
            batteryCount,
            msg.sender,
            originJurisdiction,
            destJurisdiction
        );
    }

    function recordCustodyTransfer(
        bytes32 manifestId,
        bytes32 proofNonce,
        address toParty,
        bytes32 eventHash
    ) external onlyCustodyParticipant {
        if (anchors[manifestId].anchoredAt == 0) revert InvalidInput();
        if (proofNonce == bytes32(0) || eventHash == bytes32(0) || toParty == address(0)) {
            revert InvalidInput();
        }
        if (usedProofNonces[proofNonce]) revert ReplayDetected();

        Role recipientRole = roles[toParty];
        if (
            recipientRole != Role.OEM &&
            recipientRole != Role.Carrier &&
            recipientRole != Role.Recycler
        ) {
            revert Unauthorized();
        }

        usedProofNonces[proofNonce] = true;
        emit CustodyTransferred(
            manifestId,
            proofNonce,
            msg.sender,
            toParty,
            eventHash,
            uint64(block.timestamp)
        );
    }

    function getAnchor(bytes32 manifestId) external view returns (ManifestAnchor memory) {
        return anchors[manifestId];
    }
}
