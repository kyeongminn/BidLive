package com.ssafy.bidlive.wallet.application;

import static com.ssafy.bidlive.wallet.application.TradePointChargeErrorCode.CHARGE_LIMIT_EXCEEDED;
import static com.ssafy.bidlive.wallet.application.TradePointChargeErrorCode.DUPLICATE_REQUEST;
import static com.ssafy.bidlive.wallet.application.TradePointChargeErrorCode.INVALID_CHARGE_AMOUNT;
import static com.ssafy.bidlive.wallet.application.TradePointChargeErrorCode.TRADE_WALLET_NOT_FOUND;
import static com.ssafy.bidlive.wallet.application.TradePointChargeErrorCode.UNAUTHORIZED;

import java.time.Clock;
import java.time.Instant;

import com.ssafy.bidlive.wallet.application.TradePointChargePersistence.ChargeLedgerRecord;
import com.ssafy.bidlive.wallet.application.TradePointChargePersistence.LockedTradeWallet;
import com.ssafy.bidlive.wallet.application.TradePointChargePersistence.NewCharge;
import com.ssafy.bidlive.wallet.domain.TradePointChargePolicy;
import com.ssafy.bidlive.wallet.domain.TradePointChargePolicy.DailyWindow;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** P0 거래 포인트 충전을 지갑과 CHARGE 원장에 원자적으로 반영한다. */
@Service
public class TradePointChargeService {

	private static final int MAX_IDEMPOTENCY_KEY_LENGTH = 100;

	private final TradePointChargePersistence persistence;
	private final Clock clock;

	@Autowired
	public TradePointChargeService(
		TradePointChargePersistence persistence
	) {
		this(
			persistence,
			Clock.system(TradePointChargePolicy.DAILY_LIMIT_ZONE)
		);
	}

	TradePointChargeService(
		TradePointChargePersistence persistence,
		Clock clock
	) {
		this.persistence = persistence;
		this.clock = clock;
	}

	@Transactional
	public TradePointChargeResult charge(
		TradePointChargeCommand command
	) {
		validate(command);

		persistence.lockIdempotencyKey(command.idempotencyKey());
		if (persistence.existsByIdempotencyKey(
			command.idempotencyKey()
		)) {
			throw error(DUPLICATE_REQUEST);
		}

		LockedTradeWallet wallet = persistence
			.lockTradeWallet(command.memberId())
			.orElseThrow(() -> error(TRADE_WALLET_NOT_FOUND));
		validateDailyLimit(wallet.walletId(), command.amount());

		long availableBalanceAfter;
		long balanceAfter;
		try {
			availableBalanceAfter = Math.addExact(
				wallet.availableBalance(),
				command.amount()
			);
			balanceAfter = Math.addExact(
				availableBalanceAfter,
				wallet.heldBalance()
			);
		} catch (ArithmeticException exception) {
			throw error(CHARGE_LIMIT_EXCEEDED);
		}

		ChargeLedgerRecord ledger = persistence.save(new NewCharge(
			wallet.walletId(),
			command.amount(),
			availableBalanceAfter,
			wallet.heldBalance(),
			command.idempotencyKey()
		));
		return new TradePointChargeResult(
			command.amount(),
			balanceAfter,
			ledger.heldBalanceAfter(),
			ledger.availableBalanceAfter(),
			ledger.ledgerId(),
			ledger.chargedAt()
		);
	}

	private void validate(TradePointChargeCommand command) {
		if (command == null
			|| command.memberId() == null
			|| command.memberId() <= 0) {
			throw error(UNAUTHORIZED);
		}
		if (!TradePointChargePolicy.isPositive(command.amount())) {
			throw error(INVALID_CHARGE_AMOUNT);
		}
		if (TradePointChargePolicy.exceedsSingleChargeLimit(
			command.amount()
		)) {
			throw error(CHARGE_LIMIT_EXCEEDED);
		}
		if (command.idempotencyKey() == null
			|| command.idempotencyKey().isBlank()
			|| command.idempotencyKey().length()
				> MAX_IDEMPOTENCY_KEY_LENGTH) {
			throw error(INVALID_CHARGE_AMOUNT);
		}
	}

	private void validateDailyLimit(Long walletId, long amount) {
		Instant now = clock.instant();
		DailyWindow window = TradePointChargePolicy.dailyWindow(now);
		long chargedAmountToday = persistence.sumChargedAmount(
			walletId,
			window.startInclusive(),
			window.endExclusive()
		);
		if (TradePointChargePolicy.exceedsDailyChargeLimit(
			chargedAmountToday,
			amount
		)) {
			throw error(CHARGE_LIMIT_EXCEEDED);
		}
	}

	private TradePointChargeException error(
		TradePointChargeErrorCode errorCode
	) {
		return new TradePointChargeException(errorCode);
	}
}
