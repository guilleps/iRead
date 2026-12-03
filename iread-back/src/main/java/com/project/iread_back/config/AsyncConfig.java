package com.project.iread_back.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.ThreadPoolExecutor;

/** Tareas en segundo plano. Los correos usan su propio grupo de hilos acotado. */
@Configuration
@EnableAsync
@EnableConfigurationProperties(AppMailProperties.class)
public class AsyncConfig {

    public static final String MAIL_EXECUTOR = "mailExecutor";

    /**
     * Hasta 5 correos en paralelo; el resto espera en una cola de 500.
     * Si la cola se llena, el hilo que publica el evento envía el correo él mismo:
     * la petición se vuelve más lenta, pero ningún correo se pierde.
     */
    @Bean(name = MAIL_EXECUTOR)
    public ThreadPoolTaskExecutor mailExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(5);
        executor.setMaxPoolSize(5);
        executor.setAllowCoreThreadTimeOut(true);
        executor.setQueueCapacity(500);
        executor.setThreadNamePrefix("mail-");
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
        // Al apagar el servidor, termina de enviar lo pendiente (máx. 30 s).
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(30);
        return executor;
    }
}
