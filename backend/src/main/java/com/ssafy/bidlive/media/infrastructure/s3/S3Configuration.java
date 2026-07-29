package com.ssafy.bidlive.media.infrastructure.s3;

import com.ssafy.bidlive.media.application.port.out.SnapshotStorageGateway;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;

/** 스냅샷 저장용 S3 클라이언트와 저장소 어댑터를 등록합니다. */
@Configuration
@EnableConfigurationProperties(S3Properties.class)
public class S3Configuration {

	/**
	 * 자격증명은 환경변수·인스턴스 프로파일 등 표준 체인에서 찾도록 두고 코드나 설정 파일에
	 * 비밀값을 두지 않는다. S3 호환 저장소를 쓸 때만 endpoint를 적용하고 path style로 접근한다.
	 */
	@Bean
	public S3Client snapshotS3Client(S3Properties s3Properties) {
		S3ClientBuilder builder = S3Client.builder()
			.region(Region.of(s3Properties.getRegion()))
			.credentialsProvider(DefaultCredentialsProvider.create());

		if (s3Properties.getEndpoint() != null) {
			builder.endpointOverride(s3Properties.getEndpoint())
				.forcePathStyle(true);
		}

		return builder.build();
	}

	@Bean
	public SnapshotStorageGateway snapshotStorageGateway(
		S3Client snapshotS3Client,
		S3Properties s3Properties
	) {
		return new S3SnapshotStorageGateway(snapshotS3Client, s3Properties);
	}
}
