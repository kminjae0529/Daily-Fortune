package com.chunmyung.saju.repository;

import com.chunmyung.saju.entity.PlazaWishEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface PlazaWishRepository extends JpaRepository<PlazaWishEntity, Long> {
    List<PlazaWishEntity> findTop500ByOrderByCreatedAtDesc();
    List<PlazaWishEntity> findTop100ByFulfilledAtNotNullOrderByFulfilledAtDesc();
    List<PlazaWishEntity> findByOwnerKey(String ownerKey);
    boolean existsByOwnerKeyAndText(String ownerKey, String text);
    List<PlazaWishEntity> findByOwnerKeyNotNullAndCreatedAtBefore(LocalDateTime limit);
}
