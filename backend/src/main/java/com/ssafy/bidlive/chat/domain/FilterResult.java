package com.ssafy.bidlive.chat.domain;

import java.util.Objects;
import java.util.Set;

public record FilterResult(
	String filteredContent,
	Set<MaskingCategory> maskedFields
) {

	public FilterResult {
		Objects.requireNonNull(filteredContent, "filteredContent");
		Objects.requireNonNull(maskedFields, "maskedFields");

		maskedFields = Set.copyOf(maskedFields);
	}

	public boolean masked() {
		return !maskedFields.isEmpty();
	}
}
