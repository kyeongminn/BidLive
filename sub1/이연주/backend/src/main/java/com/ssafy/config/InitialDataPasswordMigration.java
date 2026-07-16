package com.ssafy.config;

import com.ssafy.db.entity.User;
import com.ssafy.db.repository.UserRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class InitialDataPasswordMigration implements ApplicationRunner {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public InitialDataPasswordMigration(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        User initialUser = userRepository.findByUserId("test-1").orElse(null);
        if (initialUser != null && !initialUser.getPassword().startsWith("$2")) {
            initialUser.setPassword(passwordEncoder.encode(initialUser.getPassword()));
            userRepository.save(initialUser);
        }
    }
}
