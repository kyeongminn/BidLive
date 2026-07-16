package com.ssafy.db.entity;

import lombok.Getter;
import lombok.Setter;

import javax.persistence.Entity;

/**
 * 유저-컨퍼런스 참여 관계(참가자 목록) 모델 정의.
 */
@Entity
@Getter
@Setter
public class UserConference extends BaseEntity {
    Long conferenceId;
    Long userId;
}
