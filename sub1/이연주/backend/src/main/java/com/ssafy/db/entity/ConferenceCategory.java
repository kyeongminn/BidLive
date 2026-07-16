package com.ssafy.db.entity;

import lombok.Getter;
import lombok.Setter;

import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.Table;

@Entity
@Table(name = "conference_category")
@Getter
@Setter
public class ConferenceCategory extends BaseEntity {
    @Column(nullable = false, unique = true, length = 30)
    private String name;
}
