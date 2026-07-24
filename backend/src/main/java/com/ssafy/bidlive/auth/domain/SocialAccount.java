package com.ssafy.bidlive.auth.domain;

import java.time.Instant;

import com.ssafy.bidlive.member.domain.Member;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
	name = "social_account",
	uniqueConstraints = {
		@UniqueConstraint(
			name = "uq_social_account_provider_user",
			columnNames = {"provider", "provider_user_id"}
		),
		@UniqueConstraint(
			name = "uq_social_account_member_provider",
			columnNames = {"member_id", "provider"}
		)
	}
)
public class SocialAccount {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "social_account_id")
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "member_id", nullable = false)
	private Member member;

	@Enumerated(EnumType.STRING)
	@Column(name = "provider", nullable = false, length = 20)
	private SocialProvider provider;

	@Column(name = "provider_user_id", nullable = false, length = 255)
	private String providerUserId;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected SocialAccount() {
	}

	private SocialAccount(Member member, SocialProvider provider, String providerUserId) {
		this.member = member;
		this.provider = provider;
		this.providerUserId = providerUserId;
	}

	public static SocialAccount connect(
		Member member,
		SocialProvider provider,
		String providerUserId
	) {
		return new SocialAccount(member, provider, providerUserId);
	}

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
	}

	public Member getMember() {
		return member;
	}
}
