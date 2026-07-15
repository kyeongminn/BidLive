package com.ssafy.db.entity;

import javax.persistence.Column;
import javax.persistence.Entity;

import lombok.Getter;
import lombok.Setter;

/**
 * 회의방 카테고리(분류) 모델 정의.
 */
@Entity
@Getter
@Setter
public class ConferenceCategory extends BaseEntity {
    @Column(nullable = false, length = 50)
    String name;
}
