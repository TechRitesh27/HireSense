package com.p99softtraining.hiresense;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class HiresenseApplication {

	public static void main(String[] args) {
		SpringApplication.run(HiresenseApplication.class, args);
	}

}
