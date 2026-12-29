
'use strict';

// ==========================================
// Human Locator Approval Service
// ==========================================
// Purpose:
// Manage one-time human review of genuine
// browser-validated locator suggestions.
//
// Security:
// - No fabricated validation authorization.
// - No automatic source code modification.
// - No automatic browser execution.
// - No external AI communication.
// - No raw selector data in audit records.
// ==========================================

const {
    consumeValidatedReviewProposal
} = require('./locatorSuggestionValidator');


// ==========================================
// Approval Configuration
// ==========================================

const APPROVAL_VERSION = '1.0.0';

const APPROVAL_TTL_MS = 5 * 60 * 1000;

const APPROVAL_STATUSES = Object.freeze({

    PENDING: 'PENDING',

    APPROVED: 'APPROVED',

    REJECTED: 'REJECTED',

    EXPIRED: 'EXPIRED',

    CANCELLED: 'CANCELLED'

});


// ==========================================
// Standard Approval Error
// ==========================================

class LocatorApprovalError extends Error {

    constructor(code) {

        super(`Locator approval failed: ${code}`);

        this.name = 'LocatorApprovalError';

        this.code = code;

    }

}


// ==========================================
// Create One-Time Human Review Session
// ==========================================

function createLocatorApprovalSession(validationResult) {

    // Consume only genuine browser validation
    // results. Fabricated, cloned and previously
    // consumed results are rejected.

    let localProposal =
        consumeValidatedReviewProposal(
            validationResult
        );

    if (!localProposal) {

        throw new LocatorApprovalError(
            'INVALID_VALIDATED_PROPOSAL'
        );

    }

    const validatedAtMs = Date.parse(
        localProposal.validatedAt
    );

    if (!Number.isFinite(validatedAtMs)) {

        throw new LocatorApprovalError(
            'INVALID_VALIDATION_TIMESTAMP'
        );

    }

    const expiresAtMs =
        validatedAtMs + APPROVAL_TTL_MS;

    // Safe audit metadata.
    //
    // Raw attribute values, selectors and identity
    // anchors remain in the private local proposal.

    const metadata = Object.freeze({

        approvalVersion: APPROVAL_VERSION,

        proposalId: localProposal.proposalId,

        validatorVersion:
            localProposal.validatorVersion,

        testCaseId: localProposal.testCaseId,

        candidateId: localProposal.candidateId,

        strategy: localProposal.strategy,

        validatedAt: localProposal.validatedAt,

        expiresAt:
            new Date(expiresAtMs).toISOString()

    });


    let status = APPROVAL_STATUSES.PENDING;

    let reason = 'AWAITING_HUMAN_REVIEW';

    let previewRetrievedAt = null;

    let finalizedAt = null;


    // ======================================
    // Build Safe Audit Record
    // ======================================

    function buildRecord() {

        return Object.freeze({

            ...metadata,

            status,

            reason,

            previewRetrievedAt,

            finalizedAt,

            manualImplementationRequired:

                status === APPROVAL_STATUSES.APPROVED,

            automaticallyApplied: false,

            originalTestStatusModified: false

        });

    }


    // ======================================
    // Finalize Review
    // ======================================

    function finalize(nextStatus, nextReason, now) {

        status = nextStatus;

        reason = nextReason;

        finalizedAt = new Date(now).toISOString();

        // Release private review information
        // from the session after finalization.

        localProposal = null;

        return buildRecord();

    }


    // ======================================
    // Enforce Review Expiration
    // ======================================

    function refreshExpiry() {

        if (status !== APPROVAL_STATUSES.PENDING) {

            return;

        }

        const now = Date.now();

        if (

            now < validatedAtMs ||

            now >= expiresAtMs

        ) {

            finalize(

                APPROVAL_STATUSES.EXPIRED,

                'REVIEW_EXPIRED',

                now

            );

        }

    }


    // ======================================
    // Ensure Active Review Session
    // ======================================

    function requirePendingReview() {

        refreshExpiry();

        if (
            status !== APPROVAL_STATUSES.PENDING
        ) {

            throw new LocatorApprovalError(
                'REVIEW_NOT_PENDING'
            );

        }

    }


    // ======================================
    // Retrieve Private Local Preview
    // ======================================
    // This preview is intended exclusively for
    // local human inspection.
    //
    // Never include it in external requests
    // or shared automation reports.

    function getLocalReview() {

        requirePendingReview();

        if (!previewRetrievedAt) {

            previewRetrievedAt =
                new Date().toISOString();

        }

        reason = 'AWAITING_HUMAN_DECISION';

        return localProposal;

    }


    // ======================================
    // Submit Explicit Review Decision
    // ======================================

    function submitDecision(command) {

        requirePendingReview();

        // The local review information must
        // be retrieved before accepting a
        // decision.

        if (!previewRetrievedAt) {

            throw new LocatorApprovalError(
                'REVIEW_PREVIEW_REQUIRED'
            );

        }

        if (typeof command !== 'string') {

            throw new LocatorApprovalError(
                'INVALID_APPROVAL_COMMAND'
            );

        }

        // Require an explicit command bound
        // to the exact proposal identifier.

        const approveCommand =
            `APPROVE ${metadata.proposalId}`;

        const rejectCommand =
            `REJECT ${metadata.proposalId}`;

        if (

            command !== approveCommand &&

            command !== rejectCommand

        ) {

            throw new LocatorApprovalError(
                'INVALID_APPROVAL_COMMAND'
            );

        }

        const now = Date.now();

        // Recheck the expiration immediately
        // before finalizing the decision.

        if (

            now < validatedAtMs ||

            now >= expiresAtMs

        ) {

            finalize(

                APPROVAL_STATUSES.EXPIRED,

                'REVIEW_EXPIRED',

                now

            );

            throw new LocatorApprovalError(
                'REVIEW_NOT_PENDING'
            );

        }

        if (command === approveCommand) {

            return finalize(

                APPROVAL_STATUSES.APPROVED,

                'EXPLICIT_APPROVAL',

                now

            );

        }

        return finalize(

            APPROVAL_STATUSES.REJECTED,

            'EXPLICIT_REJECTION',

            now

        );

    }


    // ======================================
    // Retrieve Safe Approval Record
    // ======================================

    function getRecord() {

        refreshExpiry();

        return buildRecord();

    }


    // ======================================
    // Cancel Pending Approval
    // ======================================

    function cancel() {

        refreshExpiry();

        if (
            status !== APPROVAL_STATUSES.PENDING
        ) {

            return buildRecord();

        }

        return finalize(

            APPROVAL_STATUSES.CANCELLED,

            'REVIEW_CANCELLED',

            Date.now()

        );

    }


    // Reject stale proposals immediately.

    refreshExpiry();


    // Public session interface.
    // Private proposal data is not exposed
    // as a serializable session property.

    return Object.freeze({

        getLocalReview,

        submitDecision,

        getRecord,

        cancel

    });

}


// ==========================================
// Export Approval Service
// ==========================================

module.exports = {

    APPROVAL_VERSION,

    APPROVAL_TTL_MS,

    APPROVAL_STATUSES,

    LocatorApprovalError,

    createLocatorApprovalSession

};
